import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices, positions } from '../../../db/schema.js';
import { RedisService } from '../../../redis/redis.service.js';
import { CreateAndDispatchAlertUseCase } from '../../alerts/use-cases/create-and-dispatch-alert.use-case.js';
import { AcknowledgeCommandUseCase } from '../../commands/use-cases/acknowledge-command.use-case.js';
import { EvaluateDeviceGeofencesUseCase } from '../../geofences/use-cases/evaluate-device-geofences.use-case.js';
import { EvaluateMaintenanceAlertsUseCase } from '../../maintenance/use-cases/evaluate-maintenance-alerts.use-case.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { isRealisticJump, isValidCoordinate } from '../../../common/geo.js';
import { computeTelemetryMetrics } from '../domain/telemetry-metrics.js';
import type { TelemetryPayload } from '../domain/telemetry.types.js';
import { UnregisteredTelemetryLogger } from '../unregistered-telemetry.logger.js';
import { EvaluateTelemetryAlarmsUseCase } from './evaluate-telemetry-alarms.use-case.js';
import { HandleStatusFrameUseCase } from './handle-status-frame.use-case.js';

@Injectable()
export class HandleTelemetryUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly redis: RedisService,
    private readonly unregisteredLogger: UnregisteredTelemetryLogger,
    private readonly handleStatusFrame: HandleStatusFrameUseCase,
    private readonly ackCommand: AcknowledgeCommandUseCase,
    private readonly broadcaster: RealtimeBroadcasterService,
    private readonly evaluateAlarms: EvaluateTelemetryAlarmsUseCase,
    private readonly evaluateGeofences: EvaluateDeviceGeofencesUseCase,
    private readonly evaluateMaintenance: EvaluateMaintenanceAlertsUseCase,
    private readonly createAlert: CreateAndDispatchAlertUseCase,
  ) {}

  async execute(data: TelemetryPayload): Promise<void> {
    const [device] = await this.db.select().from(devices).where(eq(devices.imei, data.imei));
    if (!device) {
      await this.unregisteredLogger.log(data);
      return;
    }

    if (data.type === 'status') {
      await this.handleStatusFrame.execute(device, data.rawPayload);
      return;
    }

    const recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();
    const hasValidPosition =
      data.gpsValid &&
      isValidCoordinate(data.lat, data.lon) &&
      (device.lastLat == null ||
        device.lastLon == null ||
        device.lastSeenAt == null ||
        isRealisticJump(
          { lat: device.lastLat, lon: device.lastLon, recordedAt: device.lastSeenAt },
          { lat: data.lat, lon: data.lon, recordedAt },
        ));
    const metrics = computeTelemetryMetrics(device, data, recordedAt);

    let pos: typeof positions.$inferSelect | undefined;
    if (hasValidPosition) {
      [pos] = await this.db
        .insert(positions)
        .values({
          deviceId: device.id,
          lat: data.lat,
          lon: data.lon,
          speedKmh: data.speedKmh,
          course: data.course,
          altitude: data.altitude ?? 0,
          gpsValid: data.gpsValid,
          accOn: metrics.accOn,
          fuelPct: metrics.nextFuelPct ?? null,
          rawPayload: data.rawPayload,
          recordedAt,
        })
        .returning();
    }

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        status: 'online',
        motionState: metrics.motionState,
        accOn: metrics.accOn,
        lastLat: hasValidPosition ? data.lat : device.lastLat,
        lastLon: hasValidPosition ? data.lon : device.lastLon,
        lastAltitude:
          hasValidPosition && data.altitude != null ? data.altitude : device.lastAltitude,
        lastSpeedKmh: data.speedKmh,
        lastCourse: data.course,
        batteryPct: metrics.batteryPct ?? device.batteryPct,
        externalVoltageV: data.externalVoltageV ?? device.externalVoltageV,
        externalPowerConnected: metrics.externalPowerConnected,
        fuelRemainingL: metrics.nextFuelRemainingL,
        fuelPct: metrics.nextFuelPct,
        lowFuelAlertState: metrics.nextFuelAlertState,
        odometerKm: sql`${devices.odometerKm} + ${metrics.addedKm}`,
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
        motionState: metrics.motionState,
        accOn: metrics.accOn,
        batteryPct: updatedDevice.batteryPct,
        fuelPct: updatedDevice.fuelPct,
        recordedAt,
      }),
      'EX',
      86400,
    );

    if (pos) {
      this.broadcaster.broadcastPosition(updatedDevice, {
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
    }

    if (data.commandAck) {
      await this.ackCommand.execute(updatedDevice, [data.commandAck], data.rawPayload);
    } else if (data.keyword === 'tracker') {
      await this.ackCommand.execute(updatedDevice, ['locate'], data.rawPayload, 30_000);
    }

    await this.evaluateAlarms.execute(device, updatedDevice, data, metrics, recordedAt);

    if (hasValidPosition) {
      const transitions = await this.evaluateGeofences.execute(device.id, data.lat, data.lon);
      for (const tr of transitions) {
        await this.createAlert.execute(updatedDevice, {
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

    if (metrics.addedKm > 0) {
      await this.evaluateMaintenance.execute(updatedDevice);
    }
  }
}
