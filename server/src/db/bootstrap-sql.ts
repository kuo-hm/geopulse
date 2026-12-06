import type { Pool } from 'pg';

export async function bootstrapPostgisSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      google_id TEXT UNIQUE,
      name TEXT NOT NULL,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      email_verify_token TEXT,
      reset_password_token TEXT,
      reset_password_expires_at TIMESTAMPTZ,
      email_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS push_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      platform TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'expo',
      token TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS devices (
      id SERIAL PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      imei TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      plate_number TEXT,
      vehicle_type TEXT NOT NULL DEFAULT 'car',
      sim_number TEXT,
      authorized_phones TEXT[] NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'offline',
      motion_state TEXT NOT NULL DEFAULT 'parked',
      armed BOOLEAN NOT NULL DEFAULT FALSE,
      immobilized BOOLEAN NOT NULL DEFAULT FALSE,
      acc_on BOOLEAN NOT NULL DEFAULT FALSE,
      battery_pct INTEGER NOT NULL DEFAULT 100,
      external_voltage_v DOUBLE PRECISION,
      external_power_connected BOOLEAN,
      fuel_pct DOUBLE PRECISION,
      gsm_signal INTEGER,
      odometer_km DOUBLE PRECISION NOT NULL DEFAULT 0,
      overspeed_kmh INTEGER NOT NULL DEFAULT 120,
      move_radius_m INTEGER NOT NULL DEFAULT 200,
      sleep_mode TEXT NOT NULL DEFAULT 'shock',
      shock_sensitivity INTEGER NOT NULL DEFAULT 2,
      report_interval_s INTEGER NOT NULL DEFAULT 30,
      active_preset TEXT NOT NULL DEFAULT 'balanced',
      angle_upload_deg INTEGER NOT NULL DEFAULT 30,
      distance_tracking_m INTEGER,
      low_voltage_alarm_v DOUBLE PRECISION NOT NULL DEFAULT 11.8,
      timezone_offset TEXT NOT NULL DEFAULT '+0',
      last_status_raw TEXT,
      last_status_at TIMESTAMPTZ,
      settings_synced_at TIMESTAMPTZ,
      fuel_l_per_100km DOUBLE PRECISION NOT NULL DEFAULT 4.2,
      fuel_price_per_liter DOUBLE PRECISION NOT NULL DEFAULT 1.5,
      fuel_tank_capacity_l DOUBLE PRECISION NOT NULL DEFAULT 15.0,
      fuel_profile TEXT NOT NULL DEFAULT 'voge_cu525',
      rider_cargo_kg INTEGER NOT NULL DEFAULT 145,
      fuel_remaining_l DOUBLE PRECISION,
      low_fuel_threshold_pct INTEGER NOT NULL DEFAULT 20,
      low_fuel_alert_state TEXT NOT NULL DEFAULT 'ok',
      last_lat DOUBLE PRECISION,
      last_lon DOUBLE PRECISION,
      last_altitude DOUBLE PRECISION,
      last_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 0,
      last_course DOUBLE PRECISION NOT NULL DEFAULT 0,
      last_seen_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS external_voltage_v DOUBLE PRECISION;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS external_power_connected BOOLEAN;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS active_preset TEXT NOT NULL DEFAULT 'balanced';
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS angle_upload_deg INTEGER NOT NULL DEFAULT 30;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS distance_tracking_m INTEGER;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS low_voltage_alarm_v DOUBLE PRECISION NOT NULL DEFAULT 11.8;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS timezone_offset TEXT NOT NULL DEFAULT '+0';
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS last_status_raw TEXT;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS last_status_at TIMESTAMPTZ;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS settings_synced_at TIMESTAMPTZ;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS fuel_profile TEXT NOT NULL DEFAULT 'voge_cu525';
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS rider_cargo_kg INTEGER NOT NULL DEFAULT 145;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS fuel_remaining_l DOUBLE PRECISION;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS low_fuel_threshold_pct INTEGER NOT NULL DEFAULT 20;
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS low_fuel_alert_state TEXT NOT NULL DEFAULT 'ok';
    ALTER TABLE devices ADD COLUMN IF NOT EXISTS last_altitude DOUBLE PRECISION;
    CREATE INDEX IF NOT EXISTS devices_owner_idx ON devices (owner_id);

    CREATE TABLE IF NOT EXISTS fuel_logs (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      liters_added DOUBLE PRECISION NOT NULL DEFAULT 0,
      tank_level_after_l DOUBLE PRECISION NOT NULL,
      price_per_liter DOUBLE PRECISION,
      total_cost DOUBLE PRECISION,
      odometer_km DOUBLE PRECISION NOT NULL DEFAULT 0,
      lat DOUBLE PRECISION,
      lon DOUBLE PRECISION,
      location_name TEXT,
      note TEXT,
      receipt_image TEXT,
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE fuel_logs ADD COLUMN IF NOT EXISTS receipt_image TEXT;
    ALTER TABLE fuel_logs ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
    ALTER TABLE fuel_logs ADD COLUMN IF NOT EXISTS lon DOUBLE PRECISION;
    ALTER TABLE fuel_logs ADD COLUMN IF NOT EXISTS location_name TEXT;
    CREATE INDEX IF NOT EXISTS fuel_logs_device_idx ON fuel_logs (device_id, recorded_at);

    CREATE TABLE IF NOT EXISTS device_shares (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      shared_with_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'viewer',
      share_token TEXT UNIQUE,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS positions (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      lat DOUBLE PRECISION NOT NULL,
      lon DOUBLE PRECISION NOT NULL,
      speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 0,
      course DOUBLE PRECISION NOT NULL DEFAULT 0,
      altitude DOUBLE PRECISION NOT NULL DEFAULT 0,
      gps_valid BOOLEAN NOT NULL DEFAULT TRUE,
      acc_on BOOLEAN NOT NULL DEFAULT FALSE,
      fuel_pct DOUBLE PRECISION,
      raw_payload TEXT NOT NULL,
      recorded_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS positions_device_recorded_idx ON positions (device_id, recorded_at);

    CREATE TABLE IF NOT EXISTS geofences (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      fence_type TEXT NOT NULL,
      center_lat DOUBLE PRECISION,
      center_lon DOUBLE PRECISION,
      radius_m DOUBLE PRECISION,
      polygon_coords JSONB,
      alert_on_enter BOOLEAN NOT NULL DEFAULT TRUE,
      alert_on_exit BOOLEAN NOT NULL DEFAULT TRUE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS device_geofences (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      geofence_id INTEGER NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
      last_state TEXT NOT NULL DEFAULT 'unknown'
    );
    CREATE UNIQUE INDEX IF NOT EXISTS device_geofences_unique_idx ON device_geofences (device_id, geofence_id);

    CREATE TABLE IF NOT EXISTS alerts (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'warning',
      lat DOUBLE PRECISION,
      lon DOUBLE PRECISION,
      speed_kmh DOUBLE PRECISION,
      message TEXT NOT NULL,
      acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS alerts_user_id_idx ON alerts (user_id, id);

    CREATE TABLE IF NOT EXISTS commands (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      command_type TEXT NOT NULL,
      params JSONB,
      raw_command TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      error_msg TEXT,
      response_payload TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      dispatched_at TIMESTAMPTZ,
      sent_at TIMESTAMPTZ,
      acked_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ
    );
    ALTER TABLE commands ADD COLUMN IF NOT EXISTS response_payload TEXT;
    ALTER TABLE commands ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ;
    ALTER TABLE commands ADD COLUMN IF NOT EXISTS acked_at TIMESTAMPTZ;
    ALTER TABLE commands ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS commands_device_status_idx ON commands (device_id, status, id);

    CREATE TABLE IF NOT EXISTS maintenance_items (
      id SERIAL PRIMARY KEY,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      interval_km DOUBLE PRECISION,
      interval_months INTEGER,
      warn_before_km DOUBLE PRECISION NOT NULL DEFAULT 500,
      warn_before_days INTEGER NOT NULL DEFAULT 14,
      last_service_km DOUBLE PRECISION,
      last_service_at TIMESTAMPTZ,
      notes TEXT,
      alert_state TEXT NOT NULL DEFAULT 'ok',
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS maintenance_items_device_idx ON maintenance_items (device_id, enabled);

    CREATE TABLE IF NOT EXISTS maintenance_logs (
      id SERIAL PRIMARY KEY,
      item_id INTEGER NOT NULL REFERENCES maintenance_items(id) ON DELETE CASCADE,
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      service_km DOUBLE PRECISION NOT NULL,
      service_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      cost DOUBLE PRECISION,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS maintenance_logs_device_idx ON maintenance_logs (device_id, service_at);
  `);

  try {
    await pool.query(`
      CREATE EXTENSION IF NOT EXISTS postgis;
      CREATE INDEX IF NOT EXISTS positions_geog_gist_idx ON positions USING GIST ((ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography));
    `);
  } catch (err) {
    console.warn('[GeoPulse] PostGIS extension not available; using standard PostgreSQL + TypeScript spatial fallback:', String(err));
  }
}
