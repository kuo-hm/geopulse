import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gte, inArray, notInArray, or, sql } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Database } from '../../db/database.js';
import { alerts, commands, devices, positions, type Device } from '../../db/schema.js';
import { RedisService } from '../../redis/redis.service.js';
import { CommandsService, getAckTimeoutMs } from '../commands/commands.service.js';
import { GeofencesService } from '../geofences/geofences.service.js';
import { MaintenanceService } from '../maintenance/maintenance.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { computeSegmentFuelL, estimateRemainingRangeKm } from '../reports/fuel-model.js';
import { haversineKm } from '../reports/reports.service.js';

const STREAM_TELEMETRY = 'gps:telemetry';
const STREAM_STATUS = 'gps:status';
const STREAM_CMD_RESULTS = 'gps:command_results';
const GROUP_NAME = 'geopulse-server';
const CONSUMER_NAME = `consumer-${process.pid}`;

interface TelemetryPayload {
  type: string;
  imei: string;
  keyword?: string;
  alarm?: string;
  commandAck?: string;
  gpsValid: boolean;
  lat: number;
  lon: number;
  speedKmh: number;
  course: number;
  altitude: number;
  accOn?: boolean;
  batteryPct?: number;
  externalVoltageV?: number;
  externalPower?: boolean;
  fuelPct?: number;
  recordedAt: string;
  rawPayload: string;
}

const SETTING_COMMAND_TYPES = new Set([
  'set_interval',
  'set_sleep',
  'set_angle_upload',
  'set_shock_sensitivity',
  'set_move',
  'set_overspeed',
  'set_distance_tracking',
  'set_low_voltage_alarm',
  'set_timezone',
]);

@Injectable()
export class IngestionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IngestionService.name);
  private running = false;
  private blockingRedis: Redis | null = null;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly redis: RedisService,
    private readonly commandsService: CommandsService,
    private readonly geofencesService: GeofencesService,
    private readonly maintenanceService: MaintenanceService,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.running = true;
    this.blockingRedis = this.redis.createBlockingClient();
    await this.ensureGroups();
    void this.consumeLoop();
  }

  async onModuleDestroy() {
    this.running = false;
    if (this.blockingRedis) {
      try {
        await this.blockingRedis.quit();
      } catch {
        this.blockingRedis.disconnect();
      }
      this.blockingRedis = null;
    }
  }

  private async ensureGroups() {
    for (const stream of [STREAM_TELEMETRY, STREAM_STATUS, STREAM_CMD_RESULTS]) {
      try {
        await this.redis.client.xgroup('CREATE', stream, GROUP_NAME, '0', 'MKSTREAM');
      } catch (err) {
        const msg = String(err);
        if (!msg.includes('BUSYGROUP')) {
          this.logger.warn('Failed creating Redis stream group', { stream, error: msg });
        }
      }
    }
  }

  private async consumeLoop() {
    while (this.running && this.blockingRedis) {
      try {
        const res = await this.blockingRedis.xreadgroup(
          'GROUP',
          GROUP_NAME,
          CONSUMER_NAME,
          'COUNT',
          50,
          'BLOCK',
          2000,
          'STREAMS',
          STREAM_STATUS,
          STREAM_TELEMETRY,
          STREAM_CMD_RESULTS,
          '>',
          '>',
          '>',
        );
        if (!res) continue;

        for (const [stream, entries] of res as Array<[string, Array<[string, string[]]>]>) {
          for (const [id, fields] of entries) {
            const map = fieldsToMap(fields);
            try {
              if (stream === STREAM_STATUS) {
                await this.handleStatus(map.imei, map.status as 'online' | 'offline');
              } else if (stream === STREAM_TELEMETRY && map.payload) {
                await this.handleTelemetry(JSON.parse(map.payload) as TelemetryPayload);
              } else if (stream === STREAM_CMD_RESULTS) {
                await this.handleCommandResult(map);
              }
              await this.redis.client.xack(stream, GROUP_NAME, id);
            } catch (err) {
              this.logger.error('Failed processing stream entry', { stream, id, error: String(err) });
            }
          }
        }
      } catch (err) {
        if (this.running) {
          this.logger.warn('Redis stream read error', { error: String(err) });
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }
  }

  async handleStatus(imei: string, status: 'online' | 'offline') {
    if (!imei || !status) return;
    const [device] = await this.db
      .update(devices)
      .set({ status, lastSeenAt: new Date() })
      .where(eq(devices.imei, imei))
      .returning();
    if (!device) return;

    this.notifications.broadcastDeviceStatus(device.ownerId, device.id, device.imei, status);
    if (status === 'online') {
      await this.commandsService.flushPendingForDevice(device.id, device.imei);
    }
  }

  async handleTelemetry(data: TelemetryPayload) {
    const [device] = await this.db.select().from(devices).where(eq(devices.imei, data.imei));
    if (!device) {
      this.logger.warn('Received telemetry for unregistered IMEI; writing to raw log', { imei: data.imei });
      const logPath = process.env.UNREGISTERED_GPS_LOG_FILE || 'logs/unregistered-gps.jsonl';
      try {
        await mkdir(dirname(logPath), { recursive: true });
        await appendFile(
          logPath,
          `${JSON.stringify({ ts: new Date().toISOString(), ...data })}\n`,
          'utf8',
        );
      } catch (err) {
        this.logger.warn('Failed writing unregistered GPS log', { error: String(err) });
      }
      return;
    }

    if (data.type === 'status') {
      const now = new Date();
      const [statusDevice] = await this.db
        .update(devices)
        .set({
          status: 'online',
          lastSeenAt: now,
          lastStatusRaw: data.rawPayload,
          lastStatusAt: now,
        })
        .where(eq(devices.id, device.id))
        .returning();
      await this.ackMatchingCommand(device, ['query_status'], data.rawPayload);
      this.notifications.broadcastDeviceData(device.ownerId, device.id, device.imei, 'status', data.rawPayload);
      if (statusDevice) {
        this.notifications.broadcastDeviceSettings(statusDevice);
      }
      return;
    }

    const recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();
    const accOn = data.accOn ?? device.accOn;
    const batteryPct =
      data.batteryPct != null
        ? Math.max(0, Math.min(100, Math.round(data.batteryPct)))
        : undefined;
    const externalPowerConnected =
      data.alarm === 'power_cut'
        ? false
        : data.externalPower !== undefined
          ? data.externalPower
          : accOn
            ? true
            : device.externalPowerConnected;
    const motionState: 'moving' | 'idle' | 'parked' =
      data.speedKmh >= 2 ? 'moving' : accOn ? 'idle' : 'parked';

    let addedKm = 0;
    if (data.gpsValid && device.lastLat != null && device.lastLon != null) {
      const dist = haversineKm(device.lastLat, device.lastLon, data.lat, data.lon);
      const isMoving = data.speedKmh >= 2 || accOn || dist >= 0.03;
      if (dist < 50 && isMoving) addedKm = dist; // ignore parked GPS jitter & jump artifacts
    }

    const tankCapacity = device.fuelTankCapacityL > 0 ? device.fuelTankCapacityL : 15.0;
    let nextFuelRemainingL = device.fuelRemainingL;
    let nextFuelPct = data.fuelPct ?? device.fuelPct;

    if (data.fuelPct != null) {
      nextFuelRemainingL = Number(((data.fuelPct / 100) * tankCapacity).toFixed(2));
    } else if (
      nextFuelRemainingL != null &&
      device.lastLat != null &&
      device.lastLon != null &&
      device.lastSeenAt != null
    ) {
      const burnedL = computeSegmentFuelL(
        {
          lat: device.lastLat,
          lon: device.lastLon,
          speedKmh: device.lastSpeedKmh,
          altitude: device.lastAltitude,
          accOn: device.accOn,
          recordedAt: device.lastSeenAt,
        },
        {
          lat: data.lat,
          lon: data.lon,
          speedKmh: data.speedKmh,
          altitude: data.altitude ?? null,
          accOn,
          recordedAt,
        },
        {
          baseLPer100Km: device.fuelLPer100Km,
          fuelProfile: device.fuelProfile,
          riderCargoKg: device.riderCargoKg,
        },
        addedKm,
      );
      nextFuelRemainingL = Number(Math.max(0, nextFuelRemainingL - burnedL).toFixed(3));
      nextFuelPct = Math.max(0, Math.min(100, Math.round((nextFuelRemainingL / tankCapacity) * 100)));
    }

    const criticalThreshold = Math.min(10, Math.floor(device.lowFuelThresholdPct / 2));
    let nextFuelAlertState = device.lowFuelAlertState;
    let lowFuelTrigger: 'low' | 'critical' | null = null;
    if (nextFuelPct != null) {
      if (nextFuelPct <= criticalThreshold && device.lowFuelAlertState !== 'critical') {
        nextFuelAlertState = 'critical';
        lowFuelTrigger = 'critical';
      } else if (nextFuelPct <= device.lowFuelThresholdPct && device.lowFuelAlertState === 'ok') {
        nextFuelAlertState = 'low';
        lowFuelTrigger = 'low';
      }
    }

    const [pos] = await this.db
      .insert(positions)
      .values({
        deviceId: device.id,
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        course: data.course,
        altitude: data.altitude ?? 0,
        gpsValid: data.gpsValid,
        accOn,
        fuelPct: nextFuelPct ?? null,
        rawPayload: data.rawPayload,
        recordedAt,
      })
      .returning();

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        status: 'online',
        motionState,
        accOn,
        lastLat: data.gpsValid ? data.lat : device.lastLat,
        lastLon: data.gpsValid ? data.lon : device.lastLon,
        lastAltitude: data.gpsValid && data.altitude != null ? data.altitude : device.lastAltitude,
        lastSpeedKmh: data.speedKmh,
        lastCourse: data.course,
        batteryPct: batteryPct ?? device.batteryPct,
        externalVoltageV: data.externalVoltageV ?? device.externalVoltageV,
        externalPowerConnected,
        fuelRemainingL: nextFuelRemainingL,
        fuelPct: nextFuelPct,
        lowFuelAlertState: nextFuelAlertState,
        odometerKm: sql`${devices.odometerKm} + ${addedKm}`,
        lastSeenAt: recordedAt,
      })
      .where(eq(devices.id, device.id))
      .returning();

    await this.redis.client.set(
      `device:latest:${device.imei}`,
      JSON.stringify({
        deviceId: device.id,
        lat: updatedDevice.lastLat,
        lon: updatedDevice.lastLon,
        speedKmh: data.speedKmh,
        course: data.course,
        motionState,
        accOn,
        batteryPct: updatedDevice.batteryPct,
        fuelPct: updatedDevice.fuelPct,
        recordedAt,
      }),
      'EX',
      86400,
    );

    this.notifications.broadcastPosition(updatedDevice, {
      ...pos,
      batteryPct: updatedDevice.batteryPct,
      externalVoltageV: updatedDevice.externalVoltageV,
      externalPowerConnected: updatedDevice.externalPowerConnected,
      fuelRemainingL: updatedDevice.fuelRemainingL,
      fuelTankCapacityL: updatedDevice.fuelTankCapacityL,
      fuelPct: updatedDevice.fuelPct,
      lowFuelAlertState: updatedDevice.lowFuelAlertState,
      odometerKm: updatedDevice.odometerKm,
    });

    if (data.commandAck) {
      await this.ackMatchingCommand(updatedDevice, [data.commandAck], data.rawPayload);
    } else if (data.keyword === 'tracker') {
      await this.ackMatchingCommand(updatedDevice, ['locate'], data.rawPayload, 30_000);
    }

    // Evaluate alarms
    if (data.alarm) {
      await this.createAndDispatchAlert(updatedDevice, {
        type: data.alarm,
        severity: ['sos', 'power_cut', 'vibration', 'move', 'door'].includes(data.alarm) ? 'critical' : 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${device.name}: ${data.alarm.replace(/_/g, ' ')} alert`,
        recordedAt,
      });
    }

    if (data.speedKmh > device.overspeedKmh && data.alarm !== 'overspeed') {
      await this.createAndDispatchAlert(updatedDevice, {
        type: 'overspeed',
        severity: 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${device.name} exceeded speed limit (${data.speedKmh} > ${device.overspeedKmh} km/h)`,
        recordedAt,
      });
    }

    if (lowFuelTrigger && nextFuelPct != null) {
      const remL = nextFuelRemainingL != null ? `${nextFuelRemainingL.toFixed(1)}L` : `${nextFuelPct}%`;
      const rangeKm = estimateRemainingRangeKm(nextFuelRemainingL, device.fuelLPer100Km);
      const rangeTxt = rangeKm != null ? ` (~${rangeKm} km left)` : '';
      await this.createAndDispatchAlert(updatedDevice, {
        type: lowFuelTrigger === 'critical' ? 'critical_fuel' : 'low_fuel',
        severity: lowFuelTrigger === 'critical' ? 'critical' : 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message:
          lowFuelTrigger === 'critical'
            ? `${device.name}: RESERVE FUEL (${remL} / ${nextFuelPct}%)${rangeTxt} — refill immediately!`
            : `${device.name}: Low fuel (${remL} / ${nextFuelPct}%)${rangeTxt} — plan a refill.`,
        recordedAt,
      });
    }

    if (
      data.fuelPct != null &&
      device.fuelPct != null &&
      motionState === 'parked' &&
      device.fuelPct - data.fuelPct >= 10
    ) {
      await this.createAndDispatchAlert(updatedDevice, {
        type: 'fuel_theft',
        severity: 'critical',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${device.name}: sudden fuel drop (${device.fuelPct}% -> ${data.fuelPct}%) while parked`,
        recordedAt,
      });
    }

    if (data.gpsValid) {
      const transitions = await this.geofencesService.evaluateDeviceGeofences(device.id, data.lat, data.lon);
      for (const tr of transitions) {
        await this.createAndDispatchAlert(updatedDevice, {
          type: tr.event,
          severity: 'warning',
          lat: data.lat,
          lon: data.lon,
          speedKmh: data.speedKmh,
          message: `${device.name} ${tr.event === 'geofence_enter' ? 'entered' : 'exited'} geofence "${tr.geofenceName}"`,
          recordedAt,
        });
      }
    }

    if (addedKm > 0) {
      await this.maintenanceService.evaluateAlertsForDevice(updatedDevice);
    }
  }

  private async ackMatchingCommand(
    device: Device,
    commandTypes: string[],
    rawPayload: string,
    maxAgeMs = 120_000,
  ) {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const [pendingCmd] = await this.db
      .select()
      .from(commands)
      .where(
        and(
          eq(commands.deviceId, device.id),
          inArray(commands.status, ['sent', 'pending']),
          inArray(commands.commandType, commandTypes),
          or(gte(commands.sentAt, cutoff), gte(commands.dispatchedAt, cutoff)),
        ),
      )
      .orderBy(desc(commands.id))
      .limit(1);
    if (!pendingCmd) return;

    const now = new Date();
    await this.db
      .update(commands)
      .set({ status: 'acked', responsePayload: rawPayload, ackedAt: now })
      .where(eq(commands.id, pendingCmd.id));
    if (SETTING_COMMAND_TYPES.has(pendingCmd.commandType)) {
      const [syncedDevice] = await this.db
        .update(devices)
        .set({ settingsSyncedAt: now })
        .where(eq(devices.id, device.id))
        .returning();
      if (syncedDevice) {
        this.notifications.broadcastDeviceSettings(syncedDevice);
      }
    }
    this.notifications.broadcastCommandResult(
      device.ownerId,
      device.id,
      pendingCmd.id,
      'acked',
      null,
      rawPayload,
    );
  }

  private async handleCommandResult(map: Record<string, string>) {
    const commandId = Number(map.commandId);
    if (!Number.isInteger(commandId) || commandId <= 0) return;
    const status = (map.status as 'pending' | 'sent' | 'acked' | 'failed') || 'sent';
    const [existing] = await this.db.select().from(commands).where(eq(commands.id, commandId));
    if (!existing) return;
    if (existing.status === 'acked' || existing.status === 'failed' || existing.status === 'cancelled') {
      return;
    }

    const now = new Date();
    const patch: Partial<typeof commands.$inferInsert> = {
      status,
      errorMsg: map.errorMsg || null,
    };
    if (status === 'sent') {
      patch.sentAt = now;
      patch.expiresAt = new Date(now.getTime() + getAckTimeoutMs(existing.commandType));
    } else if (status === 'pending' && map.errorMsg === 'device offline') {
      patch.dispatchedAt = null;
    }

    const [updated] = await this.db
      .update(commands)
      .set(patch)
      .where(
        and(
          eq(commands.id, commandId),
          notInArray(commands.status, ['acked', 'failed', 'cancelled']),
        ),
      )
      .returning();

    if (updated) {
      const [device] = await this.db.select().from(devices).where(eq(devices.id, updated.deviceId));
      if (device) {
        if (status === 'pending' && map.errorMsg === 'device offline' && device.status === 'online') {
          await this.db
            .update(devices)
            .set({ status: 'offline' })
            .where(eq(devices.id, device.id));
          this.notifications.broadcastDeviceStatus(device.ownerId, device.id, device.imei, 'offline');
        }
        this.notifications.broadcastCommandResult(device.ownerId, device.id, updated.id, status, map.errorMsg);
      }
    }
  }

  private async createAndDispatchAlert(
    device: Device,
    input: {
      type: string;
      severity: 'info' | 'warning' | 'critical';
      lat: number;
      lon: number;
      speedKmh: number;
      message: string;
      recordedAt: Date;
    },
  ) {
    const [alert] = await this.db
      .insert(alerts)
      .values({
        deviceId: device.id,
        userId: device.ownerId,
        type: input.type,
        severity: input.severity,
        lat: input.lat,
        lon: input.lon,
        speedKmh: input.speedKmh,
        message: input.message,
        recordedAt: input.recordedAt,
      })
      .returning();
    await this.notifications.dispatchAlert(device, alert);
  }
}

function fieldsToMap(fields: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (let i = 0; i + 1 < fields.length; i += 2) {
    map[fields[i]] = fields[i + 1];
  }
  return map;
}
