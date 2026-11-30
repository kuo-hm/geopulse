import type { devices } from '../../../db/schema.js';
import type { SendCommandInput } from '../commands.schemas.js';
import { normalizeSleepMode, parseIntervalToSeconds } from './presets.js';

export const CHANNEL_COMMANDS = 'gps:commands';
export const GATEWAY_DISPATCH_TIMEOUT_MS = 20_000;
export const LOCATE_ACK_TIMEOUT_MS = 30_000;
export const DEFAULT_ACK_TIMEOUT_MS = 120_000;
export const SHORT_OFFLINE_EXPIRY_MS = 10 * 60_000;
export const DEFAULT_OFFLINE_EXPIRY_MS = 24 * 60 * 60_000;

export const SETTING_COMMAND_TYPES = new Set([
  'set_interval',
  'set_sleep',
  'set_angle_upload',
  'set_shock_sensitivity',
  'set_low_voltage_alarm',
  'set_overspeed',
  'set_move',
  'set_distance_tracking',
  'set_timezone',
]);

export function getAckTimeoutMs(commandType: string): number {
  return commandType === 'locate' ? LOCATE_ACK_TIMEOUT_MS : DEFAULT_ACK_TIMEOUT_MS;
}

export function getOfflineExpiryMs(commandType: string): number {
  return commandType === 'locate' || commandType === 'query_status'
    ? SHORT_OFFLINE_EXPIRY_MS
    : DEFAULT_OFFLINE_EXPIRY_MS;
}

export function buildCobanCommand(
  imei: string,
  commandType: string,
  params?: SendCommandInput['params'],
): string {
  const interval =
    params?.interval ?? (params?.seconds ? `${String(params.seconds).padStart(3, '0')}s` : '030s');
  switch (commandType) {
    case 'reset_factory':
      return `**,imei:${imei},A;`;
    case 'locate':
      return `**,imei:${imei},B;`;
    case 'set_interval':
      return `**,imei:${imei},C,${interval};`;
    case 'set_multi_tracking': {
      const count = String(params?.count ?? 5).padStart(3, '0');
      return `**,imei:${imei},D,${interval},${count};`;
    }
    case 'clear_alarm':
      return `**,imei:${imei},E;`;
    case 'set_move': {
      const radius = String(params?.radiusM ?? 200).padStart(4, '0');
      return `**,imei:${imei},F,${radius};`;
    }
    case 'set_geofence':
      return `**,imei:${imei},G,${params?.lat1 ?? ''},${params?.lon1 ?? ''},${params?.lat2 ?? ''},${params?.lon2 ?? ''};`;
    case 'set_overspeed': {
      const speed = String(params?.speedKmh ?? 120).padStart(3, '0');
      return `**,imei:${imei},H,${speed};`;
    }
    case 'set_timezone':
      return `**,imei:${imei},I,${params?.offset ?? '+0'};`;
    case 'cut_oil':
      return `**,imei:${imei},J;`;
    case 'resume_oil':
      return `**,imei:${imei},K;`;
    case 'arm':
      return `**,imei:${imei},L;`;
    case 'disarm':
      return `**,imei:${imei},M;`;
    case 'switch_sms_mode':
      return `**,imei:${imei},N;`;
    case 'set_angle_upload': {
      const degrees = String(params?.degrees ?? 30).padStart(3, '0');
      return `**,imei:${imei},P,${degrees};`;
    }
    case 'query_status':
      return `**,imei:${imei},Q;`;
    case 'reboot':
      return `**,imei:${imei},R;`;
    case 'set_sleep': {
      const mode = params?.mode ?? 'time';
      return `**,imei:${imei},S,${mode};`;
    }
    case 'set_distance_tracking': {
      const dist = String(params?.distanceM ?? 500).padStart(4, '0');
      return `**,imei:${imei},T,${dist};`;
    }
    case 'voice_monitor':
      return `**,imei:${imei},U;`;
    case 'low_battery_alarm':
      return `**,imei:${imei},V;`;
    case 'set_shock_sensitivity':
      return `**,imei:${imei},W,${params?.level ?? '2'};`;
    case 'cancel_tracking':
      return `**,imei:${imei},X;`;
    case 'set_low_voltage_alarm':
      return `**,imei:${imei},Z,${params?.voltage ?? '11.5'};`;
    default:
      return `**,imei:${imei},B;`;
  }
}

export function buildDeviceSettingsPatch(
  commandType: string,
  params?: SendCommandInput['params'],
): Partial<typeof devices.$inferInsert> {
  const patch: Partial<typeof devices.$inferInsert> = {};
  switch (commandType) {
    case 'cut_oil':
      patch.immobilized = true;
      break;
    case 'resume_oil':
      patch.immobilized = false;
      break;
    case 'arm':
      patch.armed = true;
      break;
    case 'disarm':
      patch.armed = false;
      break;
    case 'set_interval':
      patch.reportIntervalS = params?.seconds ?? parseIntervalToSeconds(params?.interval, 30);
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_sleep':
      patch.sleepMode = normalizeSleepMode(params?.mode);
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_angle_upload': {
      const deg = Number(params?.degrees ?? 30);
      if (Number.isFinite(deg)) patch.angleUploadDeg = Math.max(1, Math.min(180, Math.round(deg)));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_shock_sensitivity': {
      const lvl = Number(params?.level ?? 2);
      if (Number.isFinite(lvl)) patch.shockSensitivity = Math.max(1, Math.min(3, Math.round(lvl)));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_distance_tracking': {
      const dist = Number(params?.distanceM ?? 500);
      if (Number.isFinite(dist)) patch.distanceTrackingM = Math.max(1, Math.round(dist));
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    }
    case 'cancel_tracking':
      patch.distanceTrackingM = null;
      patch.activePreset = 'custom';
      patch.settingsSyncedAt = null;
      break;
    case 'set_move':
      if (params?.radiusM != null) patch.moveRadiusM = params.radiusM;
      patch.settingsSyncedAt = null;
      break;
    case 'set_overspeed':
      if (params?.speedKmh != null) patch.overspeedKmh = params.speedKmh;
      patch.settingsSyncedAt = null;
      break;
    case 'set_low_voltage_alarm': {
      const volts = Number(params?.voltage ?? 11.8);
      if (Number.isFinite(volts)) patch.lowVoltageAlarmV = volts;
      patch.settingsSyncedAt = null;
      break;
    }
    case 'set_timezone':
      if (params?.offset != null) patch.timezoneOffset = String(params.offset);
      patch.settingsSyncedAt = null;
      break;
  }
  return patch;
}
