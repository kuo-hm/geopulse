export type FuelProfileKey = 'voge_cu525' | 'motorcycle_generic' | 'car_generic' | 'custom';

export interface FuelProfileSpec {
  key: Exclude<FuelProfileKey, 'custom'>;
  label: string;
  tankCapacityL: number;
  baseLPer100Km: number;
  idleLPerHour: number;
  /** Total mass in kg (bike/vehicle wet weight + average rider/cargo) */
  totalMassKg: number;
  /** Aerodynamic drag multiplier relative to upright 500cc cruiser */
  aeroFactor: number;
}

export const VEHICLE_FUEL_PRESETS: Record<Exclude<FuelProfileKey, 'custom'>, FuelProfileSpec> = {
  voge_cu525: {
    key: 'voge_cu525',
    label: 'Voge CU525 (494cc)',
    tankCapacityL: 15.0,
    baseLPer100Km: 4.2,
    idleLPerHour: 0.45,
    totalMassKg: 333, // 188kg wet bike + 130kg rider + 15kg bags
    aeroFactor: 1.05,
  },
  motorcycle_generic: {
    key: 'motorcycle_generic',
    label: 'Standard Motorcycle',
    tankCapacityL: 14.0,
    baseLPer100Km: 4.5,
    idleLPerHour: 0.4,
    totalMassKg: 250,
    aeroFactor: 1.0,
  },
  car_generic: {
    key: 'car_generic',
    label: 'Passenger Car',
    tankCapacityL: 55.0,
    baseLPer100Km: 7.5,
    idleLPerHour: 0.8,
    totalMassKg: 1450,
    aeroFactor: 0.9,
  },
};

export interface FuelPoint {
  lat: number;
  lon: number;
  speedKmh: number;
  altitude?: number | null;
  accOn?: boolean;
  recordedAt: Date;
}

export interface FuelEstimateConfig {
  baseLPer100Km: number;
  fuelProfile?: FuelProfileKey | null;
  riderCargoKg?: number | null;
}

/**
 * Speed-dependent consumption multiplier calibrated for an upright parallel-twin motorcycle
 * (sweet spot ~65-80 km/h, higher in stop-and-go city traffic, quadratic aero drag > 90 km/h).
 */
export function speedConsumptionMultiplier(speedKmh: number, aeroFactor = 1.0): number {
  const v = Math.max(0, speedKmh);
  if (v < 2) return 0;
  if (v < 20) return 1.38;
  if (v < 45) return 1.22;
  if (v <= 85) return 0.98;
  // Quadratic aerodynamic drag rise above 85 km/h
  const excess = (v - 85) / 50;
  return 0.98 + 0.45 * aeroFactor * excess * excess;
}

export function resolveFuelProfileSpec(
  profileKey: FuelProfileKey | null | undefined,
  baseLPer100Km: number,
  riderCargoKg?: number | null,
): { idleLPerHour: number; totalMassKg: number; aeroFactor: number; baseLPer100Km: number; loadMult: number } {
  const preset =
    profileKey && profileKey !== 'custom' ? VEHICLE_FUEL_PRESETS[profileKey] : undefined;
  const isMoto = profileKey === 'voge_cu525' || profileKey === 'motorcycle_generic' || baseLPer100Km <= 5.5;
  const dryCurbKg = isMoto ? 188 : 1370;
  const effectiveRiderKg = riderCargoKg != null && riderCargoKg >= 0 ? riderCargoKg : 145;
  const totalMassKg = riderCargoKg != null ? dryCurbKg + effectiveRiderKg : (preset?.totalMassKg ?? dryCurbKg + effectiveRiderKg);
  // Extra rolling resistance above standard 80kg homologation rider (~0.4% per 10kg on a motorcycle)
  const extraKg = Math.max(0, effectiveRiderKg - 80);
  const loadMult = isMoto ? 1 + (extraKg / 10) * 0.004 : 1 + (extraKg / 100) * 0.01;
  return {
    idleLPerHour: preset?.idleLPerHour ?? (isMoto ? 0.45 : 0.75),
    totalMassKg,
    aeroFactor: preset?.aeroFactor ?? 1.0,
    baseLPer100Km: baseLPer100Km > 0 ? baseLPer100Km : (preset?.baseLPer100Km ?? 4.2),
    loadMult,
  };
}

/**
 * Computes estimated fuel burned (liters) between two consecutive GPS points,
 * accounting for distance, speed/aero drag, acceleration, elevation grade, and idling.
 */
export function computeSegmentFuelL(
  prev: FuelPoint,
  curr: FuelPoint,
  config: FuelEstimateConfig,
  distanceKm: number,
): number {
  const dtSec = (curr.recordedAt.getTime() - prev.recordedAt.getTime()) / 1000;
  if (!Number.isFinite(dtSec) || dtSec <= 0 || dtSec > 3600) {
    return 0;
  }

  const spec = resolveFuelProfileSpec(config.fuelProfile, config.baseLPer100Km, config.riderCargoKg);
  const avgSpeed = (Math.max(0, prev.speedKmh) + Math.max(0, curr.speedKmh)) / 2;

  // 1. Idling burn when ignition is ON and vehicle is stationary
  if (distanceKm < 0.005 || avgSpeed < 2) {
    if (curr.accOn || prev.accOn) {
      return (spec.idleLPerHour * dtSec) / 3600;
    }
    return 0;
  }

  // Ignore impossible GPS jumps (> 240 km/h implied)
  const impliedKmh = (distanceKm / dtSec) * 3600;
  if (impliedKmh > 240) {
    return 0;
  }

  // 2. Base distance + speed/aerodynamic drag + rider/cargo rolling load
  const speedMult = speedConsumptionMultiplier(avgSpeed, spec.aeroFactor);
  let fuelL = (distanceKm / 100) * spec.baseLPer100Km * speedMult * spec.loadMult;

  // 3. Acceleration kinetic energy penalty (only positive accel >= 1.0 m/s^2)
  const v1 = Math.max(0, prev.speedKmh) / 3.6;
  const v2 = Math.max(0, curr.speedKmh) / 3.6;
  const accelMs2 = (v2 - v1) / dtSec;
  if (accelMs2 >= 1.0 && accelMs2 <= 8.0) {
    const deltaKeJ = 0.5 * spec.totalMassKg * (v2 * v2 - v1 * v1);
    // ~28% thermal-to-wheel efficiency, gasoline ~34.2 MJ/L
    fuelL += Math.max(0, deltaKeJ / (0.28 * 34_200_000));
  }

  // 4. Elevation grade (ignore GPS altitude noise if < 25m distance or > 18% grade)
  const distM = distanceKm * 1000;
  if (
    prev.altitude != null &&
    curr.altitude != null &&
    distM >= 25
  ) {
    const deltaH = curr.altitude - prev.altitude;
    const grade = Math.abs(deltaH) / distM;
    if (grade <= 0.18) {
      if (deltaH > 0) {
        const potentialJ = spec.totalMassKg * 9.81 * deltaH;
        fuelL += potentialJ / (0.28 * 34_200_000);
      } else if (deltaH < 0) {
        // Coasting/engine-braking downhill saves up to 25% of base segment burn
        const savingsFactor = Math.min(0.25, grade * 2.0);
        fuelL *= 1 - savingsFactor;
      }
    }
  }

  return Math.max(0, fuelL);
}

export function estimateRemainingRangeKm(
  fuelRemainingL: number | null | undefined,
  baseLPer100Km: number,
): number | null {
  if (fuelRemainingL == null || !Number.isFinite(fuelRemainingL) || baseLPer100Km <= 0) {
    return null;
  }
  return Math.max(0, Math.round((fuelRemainingL / baseLPer100Km) * 100));
}
