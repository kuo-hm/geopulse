CREATE TABLE "alerts" (
	"id" serial PRIMARY KEY,
	"device_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"type" text NOT NULL,
	"severity" text DEFAULT 'warning' NOT NULL,
	"lat" double precision,
	"lon" double precision,
	"speed_kmh" double precision,
	"message" text NOT NULL,
	"acknowledged" boolean DEFAULT false NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commands" (
	"id" serial PRIMARY KEY,
	"device_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"command_type" text NOT NULL,
	"params" jsonb,
	"raw_command" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_msg" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "device_geofences" (
	"id" serial PRIMARY KEY,
	"device_id" integer NOT NULL,
	"geofence_id" integer NOT NULL,
	"last_state" text DEFAULT 'unknown' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "device_shares" (
	"id" serial PRIMARY KEY,
	"device_id" integer NOT NULL,
	"shared_with_user_id" integer,
	"role" text DEFAULT 'viewer' NOT NULL,
	"share_token" text UNIQUE,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" serial PRIMARY KEY,
	"owner_id" integer NOT NULL,
	"imei" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"plate_number" text,
	"vehicle_type" text DEFAULT 'car' NOT NULL,
	"sim_number" text,
	"authorized_phones" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'offline' NOT NULL,
	"motion_state" text DEFAULT 'parked' NOT NULL,
	"armed" boolean DEFAULT false NOT NULL,
	"immobilized" boolean DEFAULT false NOT NULL,
	"acc_on" boolean DEFAULT false NOT NULL,
	"battery_pct" integer DEFAULT 100 NOT NULL,
	"fuel_pct" double precision,
	"gsm_signal" integer,
	"odometer_km" double precision DEFAULT 0 NOT NULL,
	"overspeed_kmh" integer DEFAULT 120 NOT NULL,
	"move_radius_m" integer DEFAULT 200 NOT NULL,
	"sleep_mode" text DEFAULT 'time' NOT NULL,
	"shock_sensitivity" integer DEFAULT 2 NOT NULL,
	"report_interval_s" integer DEFAULT 30 NOT NULL,
	"fuel_l_per_100km" double precision DEFAULT 8 NOT NULL,
	"fuel_price_per_liter" double precision DEFAULT 1.5 NOT NULL,
	"fuel_tank_capacity_l" double precision DEFAULT 60 NOT NULL,
	"last_lat" double precision,
	"last_lon" double precision,
	"last_speed_kmh" double precision DEFAULT 0 NOT NULL,
	"last_course" double precision DEFAULT 0 NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "geofences" (
	"id" serial PRIMARY KEY,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"fence_type" text NOT NULL,
	"center_lat" double precision,
	"center_lon" double precision,
	"radius_m" double precision,
	"polygon_coords" jsonb,
	"alert_on_enter" boolean DEFAULT true NOT NULL,
	"alert_on_exit" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "positions" (
	"id" serial PRIMARY KEY,
	"device_id" integer NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"speed_kmh" double precision DEFAULT 0 NOT NULL,
	"course" double precision DEFAULT 0 NOT NULL,
	"altitude" double precision DEFAULT 0 NOT NULL,
	"gps_valid" boolean DEFAULT true NOT NULL,
	"acc_on" boolean DEFAULT false NOT NULL,
	"fuel_pct" double precision,
	"raw_payload" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_tokens" (
	"id" serial PRIMARY KEY,
	"user_id" integer NOT NULL,
	"platform" text NOT NULL,
	"provider" text DEFAULT 'expo' NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"email" text NOT NULL UNIQUE,
	"password_hash" text,
	"google_id" text UNIQUE,
	"name" text NOT NULL,
	"avatar_url" text,
	"role" text DEFAULT 'user' NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"email_verify_token" text,
	"reset_password_token" text,
	"reset_password_expires_at" timestamp with time zone,
	"email_alerts_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "alerts_user_id_idx" ON "alerts" ("user_id","id");--> statement-breakpoint
CREATE INDEX "commands_device_status_idx" ON "commands" ("device_id","status","id");--> statement-breakpoint
CREATE UNIQUE INDEX "device_geofences_unique_idx" ON "device_geofences" ("device_id","geofence_id");--> statement-breakpoint
CREATE INDEX "devices_owner_idx" ON "devices" ("owner_id");--> statement-breakpoint
CREATE INDEX "positions_device_recorded_idx" ON "positions" ("device_id","recorded_at");--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commands" ADD CONSTRAINT "commands_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commands" ADD CONSTRAINT "commands_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_geofences" ADD CONSTRAINT "device_geofences_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_geofences" ADD CONSTRAINT "device_geofences_geofence_id_geofences_id_fkey" FOREIGN KEY ("geofence_id") REFERENCES "geofences"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_shares" ADD CONSTRAINT "device_shares_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_shares" ADD CONSTRAINT "device_shares_shared_with_user_id_users_id_fkey" FOREIGN KEY ("shared_with_user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "geofences" ADD CONSTRAINT "geofences_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;