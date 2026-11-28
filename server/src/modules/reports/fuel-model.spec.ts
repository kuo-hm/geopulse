import { describe, expect, it } from 'vitest';
import {
  computeSegmentFuelL,
  estimateRemainingRangeKm,
  speedConsumptionMultiplier,
  VEHICLE_FUEL_PRESETS,
} from './fuel-model.js';

describe('fuel-model (Voge CU525)', () => {
  it('defines Voge CU525 specs accurately', () => {
    expect(VEHICLE_FUEL_PRESETS.voge_cu525.tankCapacityL).toBe(15);
    expect(VEHICLE_FUEL_PRESETS.voge_cu525.baseLPer100Km).toBe(4.2);
  });

  it('applies speed & aero drag curve (cruise < city < high speed)', () => {
    const cruise = speedConsumptionMultiplier(75);
    const city = speedConsumptionMultiplier(25);
    const highway = speedConsumptionMultiplier(135);
    expect(cruise).toBeLessThan(city);
    expect(cruise).toBeLessThan(highway);
  });

  it('increases fuel burn on acceleration and climbs, and burns idle fuel when ACC ON', () => {
    const t0 = new Date('2026-11-28T10:00:00Z');
    const t1 = new Date('2026-11-28T10:00:30Z');
    const cfg = { baseLPer100Km: 4.2, fuelProfile: 'voge_cu525' as const };

    const flatCruise = computeSegmentFuelL(
      { lat: 33.8, lon: -6.9, speedKmh: 75, altitude: 50, accOn: true, recordedAt: t0 },
      { lat: 33.8056, lon: -6.9, speedKmh: 75, altitude: 50, accOn: true, recordedAt: t1 },
      cfg,
      0.625,
    );

    const uphillAccel = computeSegmentFuelL(
      { lat: 33.8, lon: -6.9, speedKmh: 40, altitude: 50, accOn: true, recordedAt: t0 },
      { lat: 33.8056, lon: -6.9, speedKmh: 95, altitude: 85, accOn: true, recordedAt: t1 },
      cfg,
      0.625,
    );

    expect(uphillAccel).toBeGreaterThan(flatCruise);

    const idleBurn = computeSegmentFuelL(
      { lat: 33.8, lon: -6.9, speedKmh: 0, accOn: true, recordedAt: t0 },
      { lat: 33.8, lon: -6.9, speedKmh: 0, accOn: true, recordedAt: new Date(t0.getTime() + 60_000) },
      cfg,
      0,
    );
    expect(idleBurn).toBeCloseTo(0.0075, 4);

    const parkedBurn = computeSegmentFuelL(
      { lat: 33.8, lon: -6.9, speedKmh: 0, accOn: false, recordedAt: t0 },
      { lat: 33.8, lon: -6.9, speedKmh: 0, accOn: false, recordedAt: new Date(t0.getTime() + 60_000) },
      cfg,
      0,
    );
    expect(parkedBurn).toBe(0);
  });

  it('estimates remaining range in km', () => {
    expect(estimateRemainingRangeKm(15, 4.2)).toBe(357);
    expect(estimateRemainingRangeKm(3, 4.2)).toBe(71);
    expect(estimateRemainingRangeKm(null, 4.2)).toBeNull();
  });
});
