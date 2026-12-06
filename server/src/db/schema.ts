import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  googleId: text('google_id').unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  role: text('role').$type<'user' | 'admin'>().notNull().default('user'),
  emailVerified: boolean('email_verified').notNull().default(false),
  emailVerifyToken: text('email_verify_token'),
  resetPasswordToken: text('reset_password_token'),
  resetPasswordExpiresAt: timestamp('reset_password_expires_at', { withTimezone: true }),
  emailAlertsEnabled: boolean('email_alerts_enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const pushTokens = pgTable('push_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  platform: text('platform').$type<'ios' | 'android' | 'web'>().notNull(),
  provider: text('provider').$type<'fcm' | 'expo' | 'apns'>().notNull().default('expo'),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const devices = pgTable(
  'devices',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    imei: text('imei').notNull().unique(),
    name: text('name').notNull(),
    plateNumber: text('plate_number'),
    vehicleType: text('vehicle_type').notNull().default('car'),
    simNumber: text('sim_number'),
    authorizedPhones: text('authorized_phones').array().notNull().default([]),
    status: text('status').$type<'online' | 'offline'>().notNull().default('offline'),
    motionState: text('motion_state').$type<'moving' | 'idle' | 'parked'>().notNull().default('parked'),
    armed: boolean('armed').notNull().default(false),
    immobilized: boolean('immobilized').notNull().default(false),
    accOn: boolean('acc_on').notNull().default(false),
    batteryPct: integer('battery_pct').notNull().default(100),
    externalVoltageV: doublePrecision('external_voltage_v'),
    externalPowerConnected: boolean('external_power_connected'),
    fuelPct: doublePrecision('fuel_pct'),
    gsmSignal: integer('gsm_signal'),
    odometerKm: doublePrecision('odometer_km').notNull().default(0),
    overspeedKmh: integer('overspeed_kmh').notNull().default(120),
    moveRadiusM: integer('move_radius_m').notNull().default(200),
    sleepMode: text('sleep_mode').$type<'off' | 'time' | 'shock' | 'acc'>().notNull().default('shock'),
    shockSensitivity: integer('shock_sensitivity').notNull().default(2),
    reportIntervalS: integer('report_interval_s').notNull().default(30),
    activePreset: text('active_preset')
      .$type<'max_tracking' | 'balanced' | 'battery_friendly' | 'custom'>()
      .notNull()
      .default('balanced'),
    angleUploadDeg: integer('angle_upload_deg').notNull().default(30),
    distanceTrackingM: integer('distance_tracking_m'),
    lowVoltageAlarmV: doublePrecision('low_voltage_alarm_v').notNull().default(11.8),
    timezoneOffset: text('timezone_offset').notNull().default('+0'),
    lastStatusRaw: text('last_status_raw'),
    lastStatusAt: timestamp('last_status_at', { withTimezone: true }),
    settingsSyncedAt: timestamp('settings_synced_at', { withTimezone: true }),
    fuelLPer100Km: doublePrecision('fuel_l_per_100km').notNull().default(4.2),
    fuelPricePerLiter: doublePrecision('fuel_price_per_liter').notNull().default(1.5),
    fuelTankCapacityL: doublePrecision('fuel_tank_capacity_l').notNull().default(15.0),
    fuelProfile: text('fuel_profile')
      .$type<'voge_cu525' | 'motorcycle_generic' | 'car_generic' | 'custom'>()
      .notNull()
      .default('voge_cu525'),
    riderCargoKg: integer('rider_cargo_kg').notNull().default(145),
    fuelRemainingL: doublePrecision('fuel_remaining_l'),
    lowFuelThresholdPct: integer('low_fuel_threshold_pct').notNull().default(20),
    lowFuelAlertState: text('low_fuel_alert_state')
      .$type<'ok' | 'low' | 'critical'>()
      .notNull()
      .default('ok'),
    lastLat: doublePrecision('last_lat'),
    lastLon: doublePrecision('last_lon'),
    lastAltitude: doublePrecision('last_altitude'),
    lastSpeedKmh: doublePrecision('last_speed_kmh').notNull().default(0),
    lastCourse: doublePrecision('last_course').notNull().default(0),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('devices_owner_idx').on(t.ownerId)],
);

export const deviceShares = pgTable('device_shares', {
  id: serial('id').primaryKey(),
  deviceId: integer('device_id')
    .notNull()
    .references(() => devices.id, { onDelete: 'cascade' }),
  sharedWithUserId: integer('shared_with_user_id').references(() => users.id, { onDelete: 'cascade' }),
  role: text('role').$type<'viewer' | 'controller'>().notNull().default('viewer'),
  shareToken: text('share_token').unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const positions = pgTable(
  'positions',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    lat: doublePrecision('lat').notNull(),
    lon: doublePrecision('lon').notNull(),
    speedKmh: doublePrecision('speed_kmh').notNull().default(0),
    course: doublePrecision('course').notNull().default(0),
    altitude: doublePrecision('altitude').notNull().default(0),
    gpsValid: boolean('gps_valid').notNull().default(true),
    accOn: boolean('acc_on').notNull().default(false),
    fuelPct: doublePrecision('fuel_pct'),
    rawPayload: text('raw_payload').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('positions_device_recorded_idx').on(t.deviceId, t.recordedAt)],
);

export const geofences = pgTable('geofences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  fenceType: text('fence_type').$type<'circle' | 'polygon'>().notNull(),
  centerLat: doublePrecision('center_lat'),
  centerLon: doublePrecision('center_lon'),
  radiusM: doublePrecision('radius_m'),
  polygonCoords: jsonb('polygon_coords').$type<Array<[number, number]>>(),
  alertOnEnter: boolean('alert_on_enter').notNull().default(true),
  alertOnExit: boolean('alert_on_exit').notNull().default(true),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const deviceGeofences = pgTable(
  'device_geofences',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    geofenceId: integer('geofence_id')
      .notNull()
      .references(() => geofences.id, { onDelete: 'cascade' }),
    lastState: text('last_state').$type<'inside' | 'outside' | 'unknown'>().notNull().default('unknown'),
  },
  (t) => [uniqueIndex('device_geofences_unique_idx').on(t.deviceId, t.geofenceId)],
);

export const alerts = pgTable(
  'alerts',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    severity: text('severity').$type<'info' | 'warning' | 'critical'>().notNull().default('warning'),
    lat: doublePrecision('lat'),
    lon: doublePrecision('lon'),
    speedKmh: doublePrecision('speed_kmh'),
    message: text('message').notNull(),
    acknowledged: boolean('acknowledged').notNull().default(false),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('alerts_user_id_idx').on(t.userId, t.id)],
);

export const commands = pgTable(
  'commands',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    commandType: text('command_type').notNull(),
    params: jsonb('params').$type<Record<string, unknown>>(),
    rawCommand: text('raw_command').notNull(),
    status: text('status').$type<'pending' | 'sent' | 'acked' | 'failed' | 'cancelled'>().notNull().default('pending'),
    errorMsg: text('error_msg'),
    responsePayload: text('response_payload'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    ackedAt: timestamp('acked_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [index('commands_device_status_idx').on(t.deviceId, t.status, t.id)],
);

export const fuelLogs = pgTable(
  'fuel_logs',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventType: text('event_type').$type<'full_tank' | 'add_liters' | 'set_level'>().notNull(),
    litersAdded: doublePrecision('liters_added').notNull().default(0),
    tankLevelAfterL: doublePrecision('tank_level_after_l').notNull(),
    pricePerLiter: doublePrecision('price_per_liter'),
    totalCost: doublePrecision('total_cost'),
    odometerKm: doublePrecision('odometer_km').notNull().default(0),
    lat: doublePrecision('lat'),
    lon: doublePrecision('lon'),
    locationName: text('location_name'),
    note: text('note'),
    receiptImage: text('receipt_image'),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('fuel_logs_device_idx').on(t.deviceId, t.recordedAt)],
);

export const maintenanceItems = pgTable(
  'maintenance_items',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    category: text('category').$type<'engine' | 'drivetrain' | 'brakes' | 'fluids' | 'chassis' | 'electrical' | 'other'>().notNull().default('other'),
    intervalKm: doublePrecision('interval_km'),
    intervalMonths: integer('interval_months'),
    warnBeforeKm: doublePrecision('warn_before_km').notNull().default(500),
    warnBeforeDays: integer('warn_before_days').notNull().default(14),
    lastServiceKm: doublePrecision('last_service_km'),
    lastServiceAt: timestamp('last_service_at', { withTimezone: true }),
    notes: text('notes'),
    alertState: text('alert_state').$type<'ok' | 'due_soon' | 'overdue'>().notNull().default('ok'),
    enabled: boolean('enabled').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('maintenance_items_device_idx').on(t.deviceId, t.enabled)],
);

export const maintenanceLogs = pgTable(
  'maintenance_logs',
  {
    id: serial('id').primaryKey(),
    itemId: integer('item_id')
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: 'cascade' }),
    deviceId: integer('device_id')
      .notNull()
      .references(() => devices.id, { onDelete: 'cascade' }),
    serviceKm: doublePrecision('service_km').notNull(),
    serviceAt: timestamp('service_at', { withTimezone: true }).notNull().defaultNow(),
    cost: doublePrecision('cost'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('maintenance_logs_device_idx').on(t.deviceId, t.serviceAt)],
);

export type User = typeof users.$inferSelect;
export type Device = typeof devices.$inferSelect;
export type DeviceShare = typeof deviceShares.$inferSelect;
export type Position = typeof positions.$inferSelect;
export type Geofence = typeof geofences.$inferSelect;
export type DeviceGeofence = typeof deviceGeofences.$inferSelect;
export type Alert = typeof alerts.$inferSelect;
export type Command = typeof commands.$inferSelect;
export type PushToken = typeof pushTokens.$inferSelect;
export type FuelLog = typeof fuelLogs.$inferSelect;
export type MaintenanceItem = typeof maintenanceItems.$inferSelect;
export type MaintenanceLog = typeof maintenanceLogs.$inferSelect;
