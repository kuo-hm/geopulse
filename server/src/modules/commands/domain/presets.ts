export type TrackerPresetKey = 'max_tracking' | 'balanced' | 'battery_friendly';

export interface TrackerPresetDefinition {
  key: TrackerPresetKey;
  label: string;
  tagline: string;
  reportIntervalS: number;
  intervalCode: string;
  sleepMode: 'off' | 'time' | 'shock' | 'acc';
  angleUploadDeg: number;
  shockSensitivity: number;
  lowVoltageAlarmV: number;
}

export const TRACKER_PRESETS: Record<TrackerPresetKey, TrackerPresetDefinition> = {
  max_tracking: {
    key: 'max_tracking',
    label: 'Max Tracking',
    tagline: '10s live updates · Always active · High shock alert',
    reportIntervalS: 10,
    intervalCode: '010s',
    sleepMode: 'off',
    angleUploadDeg: 15,
    shockSensitivity: 1,
    lowVoltageAlarmV: 11.8,
  },
  balanced: {
    key: 'balanced',
    label: 'Balanced',
    tagline: '30s updates · Shock wake · Standard anti-theft',
    reportIntervalS: 30,
    intervalCode: '030s',
    sleepMode: 'shock',
    angleUploadDeg: 30,
    shockSensitivity: 2,
    lowVoltageAlarmV: 11.8,
  },
  battery_friendly: {
    key: 'battery_friendly',
    label: 'Battery Friendly',
    tagline: '5m updates · Shock sleep · Protects bike 12V battery',
    reportIntervalS: 300,
    intervalCode: '005m',
    sleepMode: 'shock',
    angleUploadDeg: 45,
    shockSensitivity: 2,
    lowVoltageAlarmV: 12.0,
  },
};

export const TRACKER_PRESET_LIST: TrackerPresetDefinition[] = [
  TRACKER_PRESETS.max_tracking,
  TRACKER_PRESETS.balanced,
  TRACKER_PRESETS.battery_friendly,
];

/** Parses Coban interval strings like "030s", "005m", "001h" into seconds. */
export function parseIntervalToSeconds(interval: string | undefined, fallbackSeconds = 30): number {
  if (!interval) return fallbackSeconds;
  const trimmed = interval.trim().toLowerCase();
  const match = /^(\d+)\s*([smh]?)$/.exec(trimmed);
  if (!match) return fallbackSeconds;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return fallbackSeconds;
  const unit = match[2] || 's';
  const mult = unit === 'h' ? 3600 : unit === 'm' ? 60 : 1;
  return Math.max(5, Math.min(86400, num * mult));
}

/** Normalizes Coban sleep mode values ('0'..'3' or 'off'|'time'|'shock'|'acc'). */
export function normalizeSleepMode(mode: string | undefined): 'off' | 'time' | 'shock' | 'acc' {
  switch ((mode ?? '').trim().toLowerCase()) {
    case 'off':
    case '0':
      return 'off';
    case 'time':
    case '1':
      return 'time';
    case 'shock':
    case '2':
    case '3':
      return 'shock';
    case 'acc':
      return 'acc';
    default:
      return 'shock';
  }
}
