// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: number;
  email: string;
  name?: string | null;
  emailVerified?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

// ---------------------------------------------------------------------------
// Shared Domain & UI Modes
// ---------------------------------------------------------------------------

export type VehicleType = 'car' | 'motorcycle' | 'truck' | 'van' | 'asset';
export type MarkerStyleMode = 'auto-3d' | 'motorcycle' | 'car' | 'truck' | 'arrow';
export type MapLayerMode = 'dark' | 'satellite' | 'hybrid';
export type TrackerPresetKey = 'max_tracking' | 'balanced' | 'battery_friendly';
export type ActivePresetValue = TrackerPresetKey | 'custom';
export type SleepMode = 'off' | 'time' | 'shock' | 'acc';
export type FuelProfileKey =
  | 'voge_cu525'
  | 'motorcycle_generic'
  | 'car_generic'
  | 'custom';
export type LowFuelAlertState = 'ok' | 'low' | 'critical';
export type AlertSeverity = 'info' | 'warning' | 'critical';

// ---------------------------------------------------------------------------
// Devices & Fuel
// ---------------------------------------------------------------------------

export interface ApiDevice {
  id: number;
  imei: string;
  name: string;
  plateNumber?: string | null;
  vehicleType: VehicleType;
  status: 'online' | 'offline';
  motionState?: 'moving' | 'idle' | 'parked';
  lastLat?: number | null;
  lastLon?: number | null;
  lastSpeedKmh?: number | null;
  lastCourse?: number | null;
  batteryPct?: number | null;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  fuelPct?: number | null;
  accOn?: boolean | null;
  immobilized?: boolean | null;
  armed?: boolean | null;
  fuelLPer100Km?: number | null;
  fuelPricePerLiter?: number | null;
  fuelTankCapacityL?: number | null;
  fuelProfile?: FuelProfileKey | null;
  riderCargoKg?: number | null;
  fuelRemainingL?: number | null;
  lowFuelThresholdPct?: number | null;
  lowFuelAlertState?: LowFuelAlertState | null;
  odometerKm?: number | null;
  overspeedKmh?: number | null;
  moveRadiusM?: number | null;
  sleepMode?: SleepMode | null;
  shockSensitivity?: number | null;
  reportIntervalS?: number | null;
  activePreset?: ActivePresetValue | null;
  angleUploadDeg?: number | null;
  distanceTrackingM?: number | null;
  lowVoltageAlarmV?: number | null;
  timezoneOffset?: string | null;
  lastStatusRaw?: string | null;
  lastStatusAt?: string | null;
  settingsSyncedAt?: string | null;
  lastSeenAt?: string | null;
}

export interface VehicleTelemetry {
  id: number;
  name: string;
  model: string;
  vehicleType: VehicleType;
  plateNumber?: string | null;
  overspeedKmh?: number | null;
  imei: string;
  online: boolean;
  speedKmh: number;
  accOn: boolean;
  batteryPct?: number;
  externalVoltageV?: number | null;
  externalPowerConnected?: number | boolean | null;
  fuelPct: number;
  fuelRemainingL?: number | null;
  fuelTankCapacityL?: number | null;
  fuelLPer100Km?: number | null;
  fuelPricePerLiter?: number | null;
  fuelProfile?: FuelProfileKey | null;
  riderCargoKg?: number | null;
  lowFuelThresholdPct?: number | null;
  lowFuelAlertState?: LowFuelAlertState | null;
  odometerKm?: number | null;
  oilCut: boolean;
  armed: boolean;
  activePreset?: ActivePresetValue | null;
  reportIntervalS?: number | null;
  sleepMode?: SleepMode | null;
  angleUploadDeg?: number | null;
  shockSensitivity?: number | null;
  moveRadiusM?: number | null;
  distanceTrackingM?: number | null;
  lowVoltageAlarmV?: number | null;
  timezoneOffset?: string | null;
  lastStatusRaw?: string | null;
  lastStatusAt?: string | null;
  settingsSyncedAt?: string | null;
  lat: number;
  lng: number;
  heading: number;
  trail: [number, number][];
  lastDataAt?: string;
  lastDataLabel?: string;
}

export interface BindDeviceInput {
  imei: string;
  name: string;
  plateNumber?: string;
  vehicleType?: VehicleType;
  fuelLPer100Km?: number;
}

export interface UpdateDeviceInput {
  name?: string;
  plateNumber?: string;
  vehicleType?: VehicleType;
  overspeedKmh?: number;
  odometerKm?: number;
  fuelLPer100Km?: number;
  fuelPricePerLiter?: number;
  fuelTankCapacityL?: number;
  fuelProfile?: FuelProfileKey;
  riderCargoKg?: number;
  lowFuelThresholdPct?: number;
}

export type FuelEventType = 'full_tank' | 'add_liters' | 'set_level';

export interface ApiFuelLog {
  id: number;
  deviceId: number;
  eventType: FuelEventType;
  litersAdded: number;
  tankLevelAfterL: number;
  pricePerLiter?: number | null;
  totalCost?: number | null;
  odometerKm: number;
  lat?: number | null;
  lon?: number | null;
  locationName?: string | null;
  note?: string | null;
  receiptImage?: string | null;
  recordedAt: string;
}

export interface ApiFuelLogsSummary {
  totalLitersAdded: number;
  totalCost: number;
  avgPricePerLiter: number | null;
  refillCount: number;
  lastRefillAt: string | null;
}

export interface ApiFuelLogsResponse {
  items: ApiFuelLog[];
  summary?: ApiFuelLogsSummary;
}

export interface LogFuelInput {
  mode: FuelEventType;
  liters?: number;
  percent?: number;
  pricePerLiter?: number;
  totalCost?: number;
  lat?: number;
  lon?: number;
  locationName?: string;
  note?: string;
  receiptImage?: string;
  recordedAt?: string;
  odometerKm?: number;
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export type CobanCommandType =
  | 'reset_factory'
  | 'locate'
  | 'set_interval'
  | 'set_multi_tracking'
  | 'clear_alarm'
  | 'set_move'
  | 'set_geofence'
  | 'set_overspeed'
  | 'set_timezone'
  | 'cut_oil'
  | 'resume_oil'
  | 'arm'
  | 'disarm'
  | 'switch_sms_mode'
  | 'set_angle_upload'
  | 'query_status'
  | 'reboot'
  | 'set_sleep'
  | 'set_distance_tracking'
  | 'voice_monitor'
  | 'low_battery_alarm'
  | 'set_shock_sensitivity'
  | 'cancel_tracking'
  | 'set_low_voltage_alarm';

export interface ApiCommand {
  id: number;
  deviceId: number;
  commandType: string;
  rawCommand: string;
  status: 'pending' | 'sent' | 'acked' | 'failed' | 'cancelled';
  errorMsg?: string | null;
  responsePayload?: string | null;
  createdAt: string;
  dispatchedAt?: string | null;
  sentAt?: string | null;
  ackedAt?: string | null;
  expiresAt?: string | null;
}

// ---------------------------------------------------------------------------
// Geofences & Alerts
// ---------------------------------------------------------------------------

export interface ApiGeofence {
  id: number;
  name: string;
  fenceType: 'circle' | 'polygon';
  centerLat?: number | null;
  centerLon?: number | null;
  radiusM?: number | null;
  polygonCoords?: [number, number][] | null;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  active: boolean;
}

export type CreateGeofenceInput =
  | {
      name: string;
      fenceType: 'circle';
      centerLat: number;
      centerLon: number;
      radiusM: number;
      alertOnEnter: boolean;
      alertOnExit: boolean;
    }
  | {
      name: string;
      fenceType: 'polygon';
      polygonCoords: [number, number][];
      alertOnEnter: boolean;
      alertOnExit: boolean;
    };

export interface UpdateGeofenceInput {
  name?: string;
  centerLat?: number;
  centerLon?: number;
  radiusM?: number;
  polygonCoords?: [number, number][];
  alertOnEnter?: boolean;
  alertOnExit?: boolean;
  active?: boolean;
}

export interface ApiAlert {
  id: number;
  deviceId: number;
  type: string;
  severity: AlertSeverity;
  message: string;
  acknowledgedAt?: string | null;
  createdAt: string;
}

export interface LiveAlertItem {
  id: string;
  title: string;
  severity: AlertSeverity;
}

// ---------------------------------------------------------------------------
// Reports, Trips & Positions
// ---------------------------------------------------------------------------

export interface ApiTripSegment {
  startTime: string;
  endTime: string;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  durationMin: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  pointCount: number;
}

export interface ApiSummaryReport {
  deviceId: number;
  deviceName: string;
  imei: string;
  from: string;
  to: string;
  totalDistanceKm: number;
  tripCount: number;
  stopCount: number;
  totalDriveMin: number;
  totalStopMin: number;
  maxSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  overspeedCount: number;
  alarmCounts: Record<string, number>;
}

export interface ApiTripsResponse {
  deviceId: number;
  from: string;
  to: string;
  tripCount: number;
  trips: ApiTripSegment[];
}

export interface ApiPosition {
  id: number;
  deviceId: number;
  lat: number;
  lon: number;
  speedKmh: number;
  course: number;
  fuelLevelPct?: number | null;
  accOn?: boolean | null;
  recordedAt: string;
}

export interface PlaybackPoint {
  time: string;
  lng: number;
  lat: number;
  speedKmh: number;
  fuelPct: number;
  isStop?: boolean;
}

export interface PlaybackSession {
  id: string;
  label: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  distanceKm: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  fuelConsumedL: number;
  points: PlaybackPoint[];
}

export interface TripLogRow {
  id: string;
  startTime: string;
  endTime: string;
  route: string;
  distanceKm: number;
  avgSpeed: number;
  maxSpeed: number;
  fuelUsedL: number;
  duration: string;
  status: 'Completed' | 'Idle Stop';
}

// ---------------------------------------------------------------------------
// Maintenance
// ---------------------------------------------------------------------------

export type MaintenanceCategory =
  | 'engine'
  | 'drivetrain'
  | 'brakes'
  | 'fluids'
  | 'chassis'
  | 'other';

export type MaintenancePresetProfile = 'voge_cu525_belt' | 'voge_cu525_chain';

export interface ApiMaintenanceItem {
  id: number;
  deviceId: number;
  key: string;
  name: string;
  category: MaintenanceCategory;
  intervalKm: number | null;
  intervalMonths: number | null;
  warnBeforeKm: number;
  warnBeforeDays: number;
  lastServiceKm: number | null;
  lastServiceAt: string | null;
  notes: string | null;
  alertState: 'ok' | 'due_soon' | 'overdue';
  enabled: boolean;
  status: 'unconfigured' | 'ok' | 'due_soon' | 'overdue';
  nextDueKm: number | null;
  remainingKm: number | null;
  nextDueAt: string | null;
  remainingDays: number | null;
  progressPct: number;
}

export interface ApiMaintenanceSummary {
  deviceId: number;
  odometerKm: number;
  overdueCount: number;
  dueSoonCount: number;
  okCount: number;
  unconfiguredCount: number;
  items: ApiMaintenanceItem[];
}

export interface ApiMaintenanceLog {
  id: number;
  itemId: number;
  deviceId: number;
  itemName: string;
  category: string;
  serviceKm: number;
  serviceAt: string;
  cost: number | null;
  notes: string | null;
}

export interface ApiMaintenanceSpecGroup {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

export interface ApiMaintenanceSpecs {
  deviceId: number;
  profile: string;
  title: string;
  groups: ApiMaintenanceSpecGroup[];
}

export interface CreateMaintenanceItemInput {
  name: string;
  category?: MaintenanceCategory;
  intervalKm?: number | null;
  intervalMonths?: number | null;
  warnBeforeKm?: number;
  warnBeforeDays?: number;
  lastServiceKm?: number | null;
  lastServiceAt?: string | null;
  notes?: string | null;
}

export interface UpdateMaintenanceItemInput {
  name?: string;
  intervalKm?: number | null;
  intervalMonths?: number | null;
  warnBeforeKm?: number;
  warnBeforeDays?: number;
  lastServiceKm?: number | null;
  lastServiceAt?: string | null;
  notes?: string | null;
  enabled?: boolean;
}

export interface LogMaintenanceServiceInput {
  serviceKm: number;
  serviceAt?: string;
  cost?: number | null;
  notes?: string | null;
}

// ---------------------------------------------------------------------------
// Public Share
// ---------------------------------------------------------------------------

export interface ApiPublicShare {
  name: string;
  plateNumber?: string | null;
  vehicleType: string;
  status: 'online' | 'offline';
  motionState?: string;
  lastLat: number | null;
  lastLon: number | null;
  lastSpeedKmh: number;
  lastCourse?: number;
  lastSeenAt: string | null;
  expiresAt?: string | null;
}
