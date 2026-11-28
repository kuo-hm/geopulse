import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { commands, devices, type Device } from '../../db/schema.js';
import { RedisService } from '../../redis/redis.service.js';
import { DevicesService } from '../devices/devices.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { SendCommandInput } from './commands.schemas.js';
import {
  normalizeSleepMode,
  parseIntervalToSeconds,
  TRACKER_PRESETS,
  type TrackerPresetKey,
} from './presets.js';

export const CHANNEL_COMMANDS = 'gps:commands';

@Injectable()
export class CommandsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly devicesService: DevicesService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
  ) {}

  async send(
    deviceId: number,
    input: SendCommandInput,
    options?: { skipSettingsSync?: boolean },
  ) {
    const user = this.authContext.requireUser();
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');
    const rawCommand = buildCobanCommand(device.imei, input.commandType, input.params);

    const [cmd] = await this.db
      .insert(commands)
      .values({
        deviceId: device.id,
        userId: user.id,
        commandType: input.commandType,
        params: input.params ?? null,
        rawCommand,
        status: 'pending',
      })
      .returning();

    // Reflect desired state flags & tracker settings on device
    const devicePatch: Partial<typeof devices.$inferInsert> = options?.skipSettingsSync
      ? {}
      : buildDeviceSettingsPatch(input.commandType, input.params);

    if (Object.keys(devicePatch).length > 0) {
      const [updatedDevice] = await this.db
        .update(devices)
        .set(devicePatch)
        .where(eq(devices.id, device.id))
        .returning();
      if (updatedDevice) {
        this.notifications.broadcastDeviceSettings(updatedDevice);
      }
    }

    if (device.status === 'online') {
      await this.publishToGateway(cmd.id, device.imei, input.commandType, rawCommand, input.params);
      const [updated] = await this.db
        .update(commands)
        .set({ status: 'sent', sentAt: new Date() })
        .where(eq(commands.id, cmd.id))
        .returning();
      return updated;
    }

    return cmd;
  }

  async applyPreset(deviceId: number, presetKey: TrackerPresetKey) {
    const preset = TRACKER_PRESETS[presetKey];
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        activePreset: preset.key,
        reportIntervalS: preset.reportIntervalS,
        sleepMode: preset.sleepMode,
        angleUploadDeg: preset.angleUploadDeg,
        shockSensitivity: preset.shockSensitivity,
        lowVoltageAlarmV: preset.lowVoltageAlarmV,
        distanceTrackingM: null,
        settingsSyncedAt: null,
      })
      .where(eq(devices.id, device.id))
      .returning();

    if (updatedDevice) {
      this.notifications.broadcastDeviceSettings(updatedDevice);
    }

    const steps: SendCommandInput[] = [
      { commandType: 'set_interval', params: { interval: preset.intervalCode } },
      { commandType: 'set_sleep', params: { mode: preset.sleepMode } },
      { commandType: 'set_angle_upload', params: { degrees: preset.angleUploadDeg } },
      { commandType: 'set_shock_sensitivity', params: { level: String(preset.shockSensitivity) } },
      { commandType: 'set_low_voltage_alarm', params: { voltage: String(preset.lowVoltageAlarmV) } },
    ];

    const dispatched = [];
    for (let i = 0; i < steps.length; i++) {
      const result = await this.send(deviceId, steps[i], { skipSettingsSync: true });
      dispatched.push(result);
      if (device.status === 'online' && i < steps.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    return {
      preset: preset.key,
      device: updatedDevice ?? device,
      commands: dispatched,
    };
  }

  async list(deviceId: number, limit = 50, after?: number) {
    await this.devicesService.findAccessible(deviceId, 'view');
    const rows = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), after ? lt(commands.id, after) : undefined))
      .orderBy(desc(commands.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async flushPendingForDevice(deviceId: number, imei: string): Promise<number> {
    const pending = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), eq(commands.status, 'pending')))
      .orderBy(asc(commands.id));

    for (const cmd of pending) {
      await this.publishToGateway(cmd.id, imei, cmd.commandType, cmd.rawCommand, cmd.params ?? undefined);
      await this.db
        .update(commands)
        .set({ status: 'sent', sentAt: new Date() })
        .where(eq(commands.id, cmd.id));
    }
    return pending.length;
  }

  private async publishToGateway(
    commandId: number,
    imei: string,
    commandType: string,
    rawCommand: string,
    params?: Record<string, unknown>,
  ) {
    await this.redis.client.publish(
      CHANNEL_COMMANDS,
      JSON.stringify({ commandId, imei, commandType, rawCommand, params }),
    );
  }
}

export function buildCobanCommand(
  imei: string,
  commandType: string,
  params?: SendCommandInput['params'],
): string {
  const interval =
    params?.interval ?? (params?.seconds ? `${String(params.seconds).padStart(3, '0')}s` : '030s');
  switch (commandType) {
    case 'reset_factory':
      return `**,imei:${imei},A;`;
    case 'locate':
      return `**,imei:${imei},B;`;
    case 'set_interval':
      return `**,imei:${imei},C,${interval};`;
    case 'set_multi_tracking': {
      const count = String(params?.count ?? 5).padStart(3, '0');
      return `**,imei:${imei},D,${interval},${count};`;
    }
    case 'clear_alarm':
      return `**,imei:${imei},E;`;
    case 'set_move': {
      const radius = String(params?.radiusM ?? 200).padStart(4, '0');
      return `**,imei:${imei},F,${radius};`;
    }
    case 'set_geofence':
      return `**,imei:${imei},G,${params?.lat1 ?? ''},${params?.lon1 ?? ''},${params?.lat2 ?? ''},${params?.lon2 ?? ''};`;
    case 'set_overspeed': {
      const speed = String(params?.speedKmh ?? 120).padStart(3, '0');
      return `**,imei:${imei},H,${speed};`;
    }
    case 'set_timezone':
      return `**,imei:${imei},I,${params?.offset ?? '+0'};`;
    case 'cut_oil':
      return `**,imei:${imei},J;`;
    case 'resume_oil':
      return `**,imei:${imei},K;`;
    case 'arm':
      return `**,imei:${imei},L;`;
    case 'disarm':
      return `**,imei:${imei},M;`;
    case 'switch_sms_mode':
      return `**,imei:${imei},N;`;
    case 'set_angle_upload': {
      const degrees = String(params?.degrees ?? 30).padStart(3, '0');
      return `**,imei:${imei},P,${degrees};`;
    }
    case 'query_status':
      return `**,imei:${imei},Q;`;
    case 'reboot':
      return `**,imei:${imei},R;`;
    case 'set_sleep': {
      const mode = params?.mode ?? 'time';
      return `**,imei:${imei},S,${mode};`;
    }
    case 'set_distance_tracking': {
      const dist = String(params?.distanceM ?? 500).padStart(4, '0');
      return `**,imei:${imei},T,${dist};`;
    }
    case 'voice_monitor':
      return `**,imei:${imei},U;`;
    case 'low_battery_alarm':
      return `**,imei:${imei},V;`;
    case 'set_shock_sensitivity':
      return `**,imei:${imei},W,${params?.level ?? '2'};`;
    case 'cancel_tracking':
      return `**,imei:${imei},X;`;
    case 'set_low_voltage_alarm':
      return `**,imei:${imei},Z,${params?.voltage ?? '11.5'};`;
    default:
      return `**,imei:${imei},B;`;
  }
}

export function buildDeviceSettingsPatch(
  commandType: string,
  params?: SendCommandInput['params'],
): Partial<typeof devices.$inferInsert> {
  const patch: Partial<typeof devices.$inferInsert> = {};
  switch (commandType) {
    case 'cut_oil':
      patch.immobilized = true;
      break;
    case 'resume_oil':
      patch.immobilized = false;
      break;
    case 'arm':
      patch.armed = true;
      break;
    case 'disarm':
      patch.armed = false;
      break;
    case 'set_interval':
      patch.reportIntervalS =
        params?.seconds ?? parseIntervalToSeconds(params?.interval, 30);
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_sleep':
      patch.sleepMode = normalizeSleepMode(params?.mode);
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_angle_upload': {
      const deg = Number(params?.degrees ?? 30);
      if (Number.isFinite(deg)) patch.angleUploadDeg = Math.max(1, Math.min(180, Math.round(deg)));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_shock_sensitivity': {
      const lvl = Number(params?.level ?? 2);
      if (Number.isFinite(lvl)) patch.shockSensitivity = Math.max(1, Math.min(3, Math.round(lvl)));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_distance_tracking': {
      const dist = Number(params?.distanceM ?? 500);
      if (Number.isFinite(dist)) patch.distanceTrackingM = Math.max(1, Math.round(dist));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'cancel_tracking':
      patch.distanceTrackingM = null;
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_move':
      if (params?.radiusM != null) patch.moveRadiusM = params.radiusM;
      patch.settingsSyncedAt = null;
      break;
    case 'set_overspeed':
      if (params?.speedKmh != null) patch.overspeedKmh = params.speedKmh;
      patch.settingsSyncedAt = null;
      break;
    case 'set_low_voltage_alarm': {
      const volts = Number(params?.voltage ?? 11.8);
      if (Number.isFinite(volts)) patch.lowVoltageAlarmV = volts;
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_timezone':
      if (params?.offset != null) patch.timezoneOffset = String(params.offset);
      patch.settingsSyncedAt = null;
      break;
  }
  return patch;
}
