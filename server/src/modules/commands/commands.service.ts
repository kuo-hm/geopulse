import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { commands, devices } from '../../db/schema.js';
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
export const GATEWAY_DISPATCH_TIMEOUT_MS = 20_000;
export const LOCATE_ACK_TIMEOUT_MS = 30_000;
export const DEFAULT_ACK_TIMEOUT_MS = 120_000;
export const SHORT_OFFLINE_EXPIRY_MS = 10 * 60_000;
export const DEFAULT_OFFLINE_EXPIRY_MS = 24 * 60 * 60_000;

const SUPERSEDABLE_SETTING_COMMANDS = new Set([
  'set_interval',
  'set_sleep',
  'set_angle_upload',
  'set_shock_sensitivity',
  'set_low_voltage_alarm',
  'set_overspeed',
  'set_move',
  'set_distance_tracking',
  'set_timezone',
]);

export function getAckTimeoutMs(commandType: string): number {
  return commandType === 'locate' ? LOCATE_ACK_TIMEOUT_MS : DEFAULT_ACK_TIMEOUT_MS;
}

export function getOfflineExpiryMs(commandType: string): number {
  return commandType === 'locate' || commandType === 'query_status'
    ? SHORT_OFFLINE_EXPIRY_MS
    : DEFAULT_OFFLINE_EXPIRY_MS;
}

@Injectable()
export class CommandsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CommandsService.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly devicesService: DevicesService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.sweepTimer = setInterval(() => {
      void this.sweepTimeouts().catch((err: unknown) => {
        this.logger.warn('Command timeout sweep error', { error: String(err) });
      });
    }, 15_000);
  }

  onModuleDestroy() {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  async send(
    deviceId: number,
    input: SendCommandInput,
    options?: { skipSettingsSync?: boolean },
  ) {
    const user = this.authContext.requireUser();
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');
    const rawCommand = buildCobanCommand(device.imei, input.commandType, input.params);

    // Supersede any older pending setting command of the same type
    if (SUPERSEDABLE_SETTING_COMMANDS.has(input.commandType)) {
      const superseded = await this.db
        .update(commands)
        .set({ status: 'cancelled', errorMsg: 'Superseded by newer command' })
        .where(
          and(
            eq(commands.deviceId, device.id),
            eq(commands.commandType, input.commandType),
            eq(commands.status, 'pending'),
          ),
        )
        .returning({ id: commands.id });
      for (const old of superseded) {
        this.notifications.broadcastCommandResult(
          device.ownerId,
          device.id,
          old.id,
          'cancelled',
          'Superseded by newer command',
        );
      }
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + getOfflineExpiryMs(input.commandType));

    const [cmd] = await this.db
      .insert(commands)
      .values({
        deviceId: device.id,
        userId: user.id,
        commandType: input.commandType,
        params: input.params ?? null,
        rawCommand,
        status: 'pending',
        expiresAt,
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
      const receivers = await this.publishToGateway(
        cmd.id,
        device.imei,
        input.commandType,
        rawCommand,
        input.params,
      );
      if (receivers === 0) {
        const errMsg = 'TCP gateway unavailable (no active subscriber)';
        const [failed] = await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: errMsg })
          .where(eq(commands.id, cmd.id))
          .returning();
        this.notifications.broadcastCommandResult(device.ownerId, device.id, cmd.id, 'failed', errMsg);
        return failed ?? cmd;
      }

      const dispatchedAt = new Date();
      const [dispatched] = await this.db
        .update(commands)
        .set({
          dispatchedAt,
          expiresAt: new Date(dispatchedAt.getTime() + GATEWAY_DISPATCH_TIMEOUT_MS),
        })
        .where(eq(commands.id, cmd.id))
        .returning();
      return dispatched ?? cmd;
    }

    return cmd;
  }

  async cancel(deviceId: number, commandId: number) {
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.id, commandId), eq(commands.deviceId, device.id)));
    if (!existing) throw new NotFoundException('Command not found');
    if (existing.status !== 'pending') {
      throw new BadRequestException(`Cannot cancel command in "${existing.status}" state`);
    }

    const [updated] = await this.db
      .update(commands)
      .set({ status: 'cancelled', errorMsg: 'Cancelled by user' })
      .where(eq(commands.id, existing.id))
      .returning();

    this.notifications.broadcastCommandResult(
      device.ownerId,
      device.id,
      existing.id,
      'cancelled',
      'Cancelled by user',
    );
    return updated;
  }

  async retry(deviceId: number, commandId: number) {
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.id, commandId), eq(commands.deviceId, device.id)));
    if (!existing) throw new NotFoundException('Command not found');
    if (existing.status !== 'failed' && existing.status !== 'cancelled') {
      throw new BadRequestException(`Only failed or cancelled commands can be retried`);
    }

    return this.send(deviceId, {
      commandType: existing.commandType as SendCommandInput['commandType'],
      params: (existing.params ?? undefined) as SendCommandInput['params'],
    });
  }

  async sweepTimeouts(now = new Date()): Promise<{ gatewayTimedOut: number; ackTimedOut: number; offlineExpired: number }> {
    const gatewayCutoff = new Date(now.getTime() - GATEWAY_DISPATCH_TIMEOUT_MS);

    // 1. Dispatched to Redis Pub/Sub, but Go gateway never confirmed TCP delivery
    const gwExpired = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'Gateway delivery timeout (no TCP confirmation)' })
      .where(
        and(
          eq(commands.status, 'pending'),
          isNotNull(commands.dispatchedAt),
          lt(commands.dispatchedAt, gatewayCutoff),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    // 2. Confirmed sent over TCP, but tracker never replied before expiresAt (or fallback 120s)
    const fallbackAckCutoff = new Date(now.getTime() - DEFAULT_ACK_TIMEOUT_MS);
    const ackExpiredByDeadline = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'No response from tracker (ACK timeout)' })
      .where(
        and(
          eq(commands.status, 'sent'),
          isNotNull(commands.expiresAt),
          lt(commands.expiresAt, now),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const ackExpiredLegacy = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'No response from tracker (ACK timeout)' })
      .where(
        and(
          eq(commands.status, 'sent'),
          isNull(commands.expiresAt),
          isNotNull(commands.sentAt),
          lt(commands.sentAt, fallbackAckCutoff),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    // 3. Queued while offline past expiresAt
    const offlineExpired = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'Expired while device offline' })
      .where(
        and(
          eq(commands.status, 'pending'),
          isNull(commands.dispatchedAt),
          isNotNull(commands.expiresAt),
          lt(commands.expiresAt, now),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const allExpired: Array<{ id: number; deviceId: number; reason: string }> = [
      ...gwExpired.map((r) => ({ ...r, reason: 'Gateway delivery timeout (no TCP confirmation)' })),
      ...ackExpiredByDeadline.map((r) => ({ ...r, reason: 'No response from tracker (ACK timeout)' })),
      ...ackExpiredLegacy.map((r) => ({ ...r, reason: 'No response from tracker (ACK timeout)' })),
      ...offlineExpired.map((r) => ({ ...r, reason: 'Expired while device offline' })),
    ];

    if (allExpired.length > 0) {
      const ownerCache = new Map<number, number>();
      for (const item of allExpired) {
        let ownerId = ownerCache.get(item.deviceId);
        if (ownerId == null) {
          const [dev] = await this.db
            .select({ ownerId: devices.ownerId })
            .from(devices)
            .where(eq(devices.id, item.deviceId));
          if (dev) {
            ownerId = dev.ownerId;
            ownerCache.set(item.deviceId, ownerId);
          }
        }
        if (ownerId != null) {
          this.notifications.broadcastCommandResult(ownerId, item.deviceId, item.id, 'failed', item.reason);
        }
      }
    }

    return {
      gatewayTimedOut: gwExpired.length,
      ackTimedOut: ackExpiredByDeadline.length + ackExpiredLegacy.length,
      offlineExpired: offlineExpired.length,
    };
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
    const now = new Date();
    const pending = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), eq(commands.status, 'pending')))
      .orderBy(asc(commands.id));

    let flushed = 0;
    for (let i = 0; i < pending.length; i++) {
      const cmd = pending[i];
      if (cmd.expiresAt && cmd.expiresAt < now) {
        await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: 'Expired while device offline' })
          .where(eq(commands.id, cmd.id));
        continue;
      }

      const receivers = await this.publishToGateway(
        cmd.id,
        imei,
        cmd.commandType,
        cmd.rawCommand,
        cmd.params ?? undefined,
      );
      if (receivers === 0) {
        await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: 'TCP gateway unavailable (no active subscriber)' })
          .where(eq(commands.id, cmd.id));
        continue;
      }

      const dispatchedAt = new Date();
      await this.db
        .update(commands)
        .set({
          dispatchedAt,
          expiresAt: new Date(dispatchedAt.getTime() + GATEWAY_DISPATCH_TIMEOUT_MS),
        })
        .where(eq(commands.id, cmd.id));
      flushed++;

      if (i < pending.length - 1) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    return flushed;
  }

  private async publishToGateway(
    commandId: number,
    imei: string,
    commandType: string,
    rawCommand: string,
    params?: Record<string, unknown>,
  ): Promise<number> {
    return this.redis.client.publish(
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
