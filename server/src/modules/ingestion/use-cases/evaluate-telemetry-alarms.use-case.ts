import { Injectable } from '@nestjs/common';
import type { Device } from '../../../db/schema.js';
import { CreateAndDispatchAlertUseCase } from '../../alerts/use-cases/create-and-dispatch-alert.use-case.js';
import { estimateRemainingRangeKm } from '../../reports/domain/fuel-model.js';
import type { ComputedTelemetryMetrics } from '../domain/telemetry-metrics.js';
import type { TelemetryPayload } from '../domain/telemetry.types.js';

@Injectable()
export class EvaluateTelemetryAlarmsUseCase {
  constructor(private readonly createAlert: CreateAndDispatchAlertUseCase) {}

  async execute(
    previousDevice: Device,
    updatedDevice: Device,
    data: TelemetryPayload,
    metrics: ComputedTelemetryMetrics,
    recordedAt: Date,
  ): Promise<void> {
    if (data.alarm) {
      await this.createAlert.execute(updatedDevice, {
        type: data.alarm,
        severity: ['sos', 'power_cut', 'vibration', 'move', 'door'].includes(data.alarm)
          ? 'critical'
          : 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${previousDevice.name}: ${data.alarm.replace(/_/g, ' ')} alert`,
        recordedAt,
      });
    }

    if (data.speedKmh > previousDevice.overspeedKmh && data.alarm !== 'overspeed') {
      await this.createAlert.execute(updatedDevice, {
        type: 'overspeed',
        severity: 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${previousDevice.name} exceeded speed limit (${data.speedKmh} > ${previousDevice.overspeedKmh} km/h)`,
        recordedAt,
      });
    }

    if (metrics.lowFuelTrigger && metrics.nextFuelPct != null) {
      const remL =
        metrics.nextFuelRemainingL != null
          ? `${metrics.nextFuelRemainingL.toFixed(1)}L`
          : `${metrics.nextFuelPct}%`;
      const rangeKm = estimateRemainingRangeKm(
        metrics.nextFuelRemainingL,
        previousDevice.fuelLPer100Km,
      );
      const rangeTxt = rangeKm != null ? ` (~${rangeKm} km left)` : '';
      await this.createAlert.execute(updatedDevice, {
        type: metrics.lowFuelTrigger === 'critical' ? 'critical_fuel' : 'low_fuel',
        severity: metrics.lowFuelTrigger === 'critical' ? 'critical' : 'warning',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message:
          metrics.lowFuelTrigger === 'critical'
            ? `${previousDevice.name}: RESERVE FUEL (${remL} / ${metrics.nextFuelPct}%)${rangeTxt} — refill immediately!`
            : `${previousDevice.name}: Low fuel (${remL} / ${metrics.nextFuelPct}%)${rangeTxt} — plan a refill.`,
        recordedAt,
      });
    }

    if (
      data.fuelPct != null &&
      previousDevice.fuelPct != null &&
      metrics.motionState === 'parked' &&
      previousDevice.fuelPct - data.fuelPct >= 10
    ) {
      await this.createAlert.execute(updatedDevice, {
        type: 'fuel_theft',
        severity: 'critical',
        lat: data.lat,
        lon: data.lon,
        speedKmh: data.speedKmh,
        message: `${previousDevice.name}: sudden fuel drop (${previousDevice.fuelPct}% -> ${data.fuelPct}%) while parked`,
        recordedAt,
      });
    }
  }
}
