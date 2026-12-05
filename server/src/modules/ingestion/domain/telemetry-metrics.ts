import { haversineKm, isRealisticJump, isValidCoordinate } from '../../../common/geo.js';
import type { Device } from '../../../db/schema.js';
import { computeSegmentFuelL } from '../../reports/domain/fuel-model.js';
import type { TelemetryPayload } from './telemetry.types.js';

export interface ComputedTelemetryMetrics {
  accOn: boolean;
  batteryPct: number | undefined;
  externalPowerConnected: boolean | null;
  motionState: 'moving' | 'idle' | 'parked';
  addedKm: number;
  nextFuelRemainingL: number | null;
  nextFuelPct: number | null;
  nextFuelAlertState: 'ok' | 'low' | 'critical';
  lowFuelTrigger: 'low' | 'critical' | null;
}

export function computeTelemetryMetrics(
  device: Pick<
    Device,
    | 'accOn'
    | 'externalPowerConnected'
    | 'lastLat'
    | 'lastLon'
    | 'lastSpeedKmh'
    | 'lastAltitude'
    | 'lastSeenAt'
    | 'fuelTankCapacityL'
    | 'fuelRemainingL'
    | 'fuelPct'
    | 'fuelLPer100Km'
    | 'fuelProfile'
    | 'riderCargoKg'
    | 'lowFuelThresholdPct'
    | 'lowFuelAlertState'
  >,
  data: TelemetryPayload,
  recordedAt: Date,
): ComputedTelemetryMetrics {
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
  if (
    data.gpsValid &&
    isValidCoordinate(data.lat, data.lon) &&
    device.lastLat != null &&
    device.lastLon != null
  ) {
    const dist = haversineKm(device.lastLat, device.lastLon, data.lat, data.lon);
    const isMoving = data.speedKmh >= 2 || accOn || dist >= 0.03;
    const realistic =
      device.lastSeenAt == null
        ? dist < 50
        : isRealisticJump(
            { lat: device.lastLat, lon: device.lastLon, recordedAt: device.lastSeenAt },
            { lat: data.lat, lon: data.lon, recordedAt },
          );
    if (realistic && isMoving) addedKm = dist; // ignore parked GPS jitter & jump artifacts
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

  return {
    accOn,
    batteryPct,
    externalPowerConnected,
    motionState,
    addedKm,
    nextFuelRemainingL,
    nextFuelPct,
    nextFuelAlertState,
    lowFuelTrigger,
  };
}
