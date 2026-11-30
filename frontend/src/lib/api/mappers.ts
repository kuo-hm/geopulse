import type {
  ApiAlert,
  ApiDevice,
  LiveAlertItem,
  VehicleTelemetry,
} from './types';

export const DEFAULT_LATITUDE = 33.88355171967419;
export const DEFAULT_LONGITUDE = -6.9663264745754025;

export const DEFAULT_VEHICLE_DEFAULTS = {
  tankCapacityLiters: 15,
  fuelLPer100Km: 4.2,
  fuelPricePerLiter: 1.5,
  fuelProfile: 'voge_cu525',
  riderCargoKg: 145,
  lowFuelThresholdPct: 20,
  reportIntervalSeconds: 30,
  sleepMode: 'shock',
  angleUploadDegrees: 30,
  shockSensitivity: 2,
  moveRadiusMeters: 200,
  lowVoltageAlarmVolts: 11.8,
  timezoneOffset: '+0',
} as const;

export function mapApiDeviceToVehicle(
  device: ApiDevice,
  previousVehicle?: VehicleTelemetry,
): VehicleTelemetry {
  const latitude = device.lastLat ?? previousVehicle?.lat ?? DEFAULT_LATITUDE;
  const longitude = device.lastLon ?? previousVehicle?.lng ?? DEFAULT_LONGITUDE;

  const existingTrail = previousVehicle?.trail ?? [];
  const lastTrailPoint = existingTrail[existingTrail.length - 1];
  const hasSameLastPoint =
    lastTrailPoint !== undefined &&
    lastTrailPoint[0] === longitude &&
    lastTrailPoint[1] === latitude;

  const nextTrail: [number, number][] =
    existingTrail.length === 0
      ? [[longitude, latitude]]
      : hasSameLastPoint
        ? existingTrail
        : [...existingTrail.slice(-40), [longitude, latitude]];

  return {
    id: device.id,
    name: device.name,
    model: device.vehicleType || 'Baanool GPS-311',
    vehicleType: device.vehicleType ?? 'car',
    plateNumber: device.plateNumber ?? null,
    overspeedKmh: device.overspeedKmh ?? null,
    imei: device.imei,
    online: device.status === 'online',
    speedKmh: Math.round(device.lastSpeedKmh ?? 0),
    accOn: Boolean(device.accOn),
    batteryPct: device.batteryPct ?? undefined,
    externalVoltageV: device.externalVoltageV ?? null,
    externalPowerConnected: device.externalPowerConnected ?? null,
    fuelPct: Math.round(device.fuelPct ?? 0),
    fuelRemainingL: device.fuelRemainingL ?? null,
    fuelTankCapacityL:
      device.fuelTankCapacityL ?? DEFAULT_VEHICLE_DEFAULTS.tankCapacityLiters,
    fuelLPer100Km:
      device.fuelLPer100Km ?? DEFAULT_VEHICLE_DEFAULTS.fuelLPer100Km,
    fuelPricePerLiter:
      device.fuelPricePerLiter ?? DEFAULT_VEHICLE_DEFAULTS.fuelPricePerLiter,
    fuelProfile: device.fuelProfile ?? DEFAULT_VEHICLE_DEFAULTS.fuelProfile,
    riderCargoKg: device.riderCargoKg ?? DEFAULT_VEHICLE_DEFAULTS.riderCargoKg,
    lowFuelThresholdPct:
      device.lowFuelThresholdPct ?? DEFAULT_VEHICLE_DEFAULTS.lowFuelThresholdPct,
    lowFuelAlertState: device.lowFuelAlertState ?? 'ok',
    odometerKm: device.odometerKm ?? 0,
    oilCut: Boolean(device.immobilized),
    armed: Boolean(device.armed),
    activePreset: device.activePreset ?? 'balanced',
    reportIntervalS:
      device.reportIntervalS ?? DEFAULT_VEHICLE_DEFAULTS.reportIntervalSeconds,
    sleepMode: device.sleepMode ?? DEFAULT_VEHICLE_DEFAULTS.sleepMode,
    angleUploadDeg:
      device.angleUploadDeg ?? DEFAULT_VEHICLE_DEFAULTS.angleUploadDegrees,
    shockSensitivity:
      device.shockSensitivity ?? DEFAULT_VEHICLE_DEFAULTS.shockSensitivity,
    moveRadiusM: device.moveRadiusM ?? DEFAULT_VEHICLE_DEFAULTS.moveRadiusMeters,
    distanceTrackingM: device.distanceTrackingM ?? null,
    lowVoltageAlarmV:
      device.lowVoltageAlarmV ?? DEFAULT_VEHICLE_DEFAULTS.lowVoltageAlarmVolts,
    timezoneOffset:
      device.timezoneOffset ?? DEFAULT_VEHICLE_DEFAULTS.timezoneOffset,
    lastStatusRaw: device.lastStatusRaw ?? null,
    lastStatusAt: device.lastStatusAt ?? null,
    settingsSyncedAt: device.settingsSyncedAt ?? null,
    lat: latitude,
    lng: longitude,
    heading: device.lastCourse ?? previousVehicle?.heading ?? 0,
    trail: nextTrail,
    lastDataAt: previousVehicle?.lastDataAt,
    lastDataLabel: previousVehicle?.lastDataLabel,
  };
}

export function mapApiAlertToLiveAlert(alert: ApiAlert): LiveAlertItem {
  return {
    id: String(alert.id),
    title: alert.message,
    severity: alert.severity ?? 'warning',
  };
}
