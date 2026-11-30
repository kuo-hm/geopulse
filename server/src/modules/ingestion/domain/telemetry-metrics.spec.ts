import { describe, expect, it } from 'vitest';
import { computeTelemetryMetrics } from './telemetry-metrics.js';

describe('computeTelemetryMetrics', () => {
  const baseDevice = {
    accOn: false,
    externalPowerConnected: true,
    lastLat: 33.5731,
    lastLon: -7.5898,
    lastSpeedKmh: 0,
    lastAltitude: 50,
    lastSeenAt: new Date('2026-11-30T10:00:00Z'),
    fuelTankCapacityL: 15.0,
    fuelRemainingL: 3.1,
    fuelPct: 21,
    fuelLPer100Km: 4.2,
    fuelProfile: 'voge_cu525' as const,
    riderCargoKg: 145,
    lowFuelThresholdPct: 20,
    lowFuelAlertState: 'ok' as const,
  };

  it('computes distance, burns segment fuel, and triggers low fuel threshold crossing', () => {
    const t1 = new Date('2026-11-30T10:03:00Z');
    const metrics = computeTelemetryMetrics(
      baseDevice,
      {
        type: 'position',
        imei: '123456789012345',
        gpsValid: true,
        lat: 33.6031,
        lon: -7.5898,
        speedKmh: 65,
        course: 0,
        altitude: 55,
        accOn: true,
        recordedAt: t1.toISOString(),
        rawPayload: 'raw',
      },
      t1,
    );

    expect(metrics.motionState).toBe('moving');
    expect(metrics.addedKm).toBeGreaterThan(3.0);
    expect(metrics.nextFuelRemainingL).toBeLessThan(3.1);
    expect(metrics.nextFuelPct).toBeLessThanOrEqual(20);
    expect(metrics.lowFuelTrigger).toBe('low');
    expect(metrics.nextFuelAlertState).toBe('low');
  });

  it('marks external power disconnected on power_cut alarm and ignores parked jitter', () => {
    const t1 = new Date('2026-11-30T10:01:00Z');
    const metrics = computeTelemetryMetrics(
      baseDevice,
      {
        type: 'position',
        imei: '123456789012345',
        alarm: 'power_cut',
        gpsValid: true,
        lat: 33.57315,
        lon: -7.5898,
        speedKmh: 0,
        course: 0,
        altitude: 50,
        accOn: false,
        recordedAt: t1.toISOString(),
        rawPayload: 'raw',
      },
      t1,
    );

    expect(metrics.externalPowerConnected).toBe(false);
    expect(metrics.motionState).toBe('parked');
    expect(metrics.addedKm).toBe(0);
  });
});
