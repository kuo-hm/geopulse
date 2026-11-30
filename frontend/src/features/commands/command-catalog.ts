import type {
  ApiCommand,
  CobanCommandType,
  TrackerPresetKey,
} from '@/lib/api';

export interface CommandParamDef {
  key: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  type: 'text' | 'number' | 'select';
  options?: Array<{ value: string; label: string }>;
}

export type CommandCategory = 'Tracking' | 'Security' | 'Alerts' | 'Device';

export interface CommandDef {
  type: CobanCommandType;
  code: string;
  label: string;
  description: string;
  category: CommandCategory;
  danger?: boolean;
  params: CommandParamDef[];
}

export const COMMAND_CATEGORIES: readonly CommandCategory[] = [
  'Tracking',
  'Security',
  'Alerts',
  'Device',
];

export const COBAN_COMMANDS: CommandDef[] = [
  {
    type: 'locate',
    code: 'B',
    label: 'Locate Now',
    description: 'Request a single immediate GPS location report',
    category: 'Tracking',
    params: [],
  },
  {
    type: 'set_interval',
    code: 'C',
    label: 'Set Interval',
    description:
      'Start continuous tracking at fixed time intervals (e.g. 030s, 005m)',
    category: 'Tracking',
    params: [
      {
        key: 'interval',
        label: 'Interval',
        placeholder: '030s',
        defaultValue: '030s',
        type: 'text',
      },
    ],
  },
  {
    type: 'set_multi_tracking',
    code: 'D',
    label: 'Multi Tracking',
    description: 'Send a fixed count of location updates at a given interval',
    category: 'Tracking',
    params: [
      {
        key: 'interval',
        label: 'Interval',
        placeholder: '030s',
        defaultValue: '030s',
        type: 'text',
      },
      {
        key: 'count',
        label: 'Count (1-999)',
        placeholder: '5',
        defaultValue: '5',
        type: 'number',
      },
    ],
  },
  {
    type: 'set_distance_tracking',
    code: 'T',
    label: 'Distance Tracking',
    description: 'Upload location automatically every X meters traveled',
    category: 'Tracking',
    params: [
      {
        key: 'distanceM',
        label: 'Distance (m)',
        placeholder: '500',
        defaultValue: '500',
        type: 'number',
      },
    ],
  },
  {
    type: 'set_angle_upload',
    code: 'P',
    label: 'Angle Upload',
    description: 'Upload location when heading changes by degrees (1-180)',
    category: 'Tracking',
    params: [
      {
        key: 'degrees',
        label: 'Degrees (1-180)',
        placeholder: '30',
        defaultValue: '30',
        type: 'number',
      },
    ],
  },
  {
    type: 'cancel_tracking',
    code: 'X',
    label: 'Cancel Tracking',
    description: 'Stop active continuous or multi-time tracking',
    category: 'Tracking',
    params: [],
  },
  {
    type: 'cut_oil',
    code: 'J',
    label: 'Cut Oil & Engine',
    description: 'Trigger immobilizer relay to cut fuel/power',
    category: 'Security',
    danger: true,
    params: [],
  },
  {
    type: 'resume_oil',
    code: 'K',
    label: 'Resume Oil',
    description: 'Release immobilizer relay to restore fuel/power',
    category: 'Security',
    params: [],
  },
  {
    type: 'arm',
    code: 'L',
    label: 'Arm Security',
    description: 'Arm vehicle security/door/ACC alarms',
    category: 'Security',
    params: [],
  },
  {
    type: 'disarm',
    code: 'M',
    label: 'Disarm Security',
    description: 'Disarm vehicle security alarms',
    category: 'Security',
    params: [],
  },
  {
    type: 'voice_monitor',
    code: 'U',
    label: 'Voice Monitor',
    description: 'Switch device to voice monitor/listen-in mode',
    category: 'Security',
    params: [],
  },
  {
    type: 'clear_alarm',
    code: 'E',
    label: 'Clear Alarm',
    description: 'Cancel/acknowledge active SOS or sensor alarms',
    category: 'Alerts',
    params: [],
  },
  {
    type: 'set_move',
    code: 'F',
    label: 'Movement Alert',
    description: 'Alert if parked vehicle moves beyond radius (meters)',
    category: 'Alerts',
    params: [
      {
        key: 'radiusM',
        label: 'Radius (m)',
        placeholder: '200',
        defaultValue: '200',
        type: 'number',
      },
    ],
  },
  {
    type: 'set_geofence',
    code: 'G',
    label: 'Hardware Geofence',
    description:
      'Set rectangular geofence (NMEA DDMM.MMMM[N/S], DDDMM.MMMM[E/W])',
    category: 'Alerts',
    params: [
      {
        key: 'lat1',
        label: 'Lat 1',
        placeholder: '3401.2345N',
        defaultValue: '3401.2345N',
        type: 'text',
      },
      {
        key: 'lon1',
        label: 'Lon 1',
        placeholder: '00650.1234W',
        defaultValue: '00650.1234W',
        type: 'text',
      },
      {
        key: 'lat2',
        label: 'Lat 2',
        placeholder: '3402.2345N',
        defaultValue: '3402.2345N',
        type: 'text',
      },
      {
        key: 'lon2',
        label: 'Lon 2',
        placeholder: '00649.1234W',
        defaultValue: '00649.1234W',
        type: 'text',
      },
    ],
  },
  {
    type: 'set_overspeed',
    code: 'H',
    label: 'Overspeed Threshold',
    description: 'Set maximum speed threshold alert (km/h)',
    category: 'Alerts',
    params: [
      {
        key: 'speedKmh',
        label: 'Speed (km/h)',
        placeholder: '120',
        defaultValue: '120',
        type: 'number',
      },
    ],
  },
  {
    type: 'set_shock_sensitivity',
    code: 'W',
    label: 'Shock Sensitivity',
    description: 'Configure vibration/shock sensor sensitivity (1-3)',
    category: 'Alerts',
    params: [
      {
        key: 'level',
        label: 'Level',
        placeholder: '2',
        defaultValue: '2',
        type: 'select',
        options: [
          { value: '1', label: '1 - High' },
          { value: '2', label: '2 - Medium' },
          { value: '3', label: '3 - Low' },
        ],
      },
    ],
  },
  {
    type: 'low_battery_alarm',
    code: 'V',
    label: 'Low Battery Alarm',
    description: 'Toggle or check internal backup battery alert',
    category: 'Alerts',
    params: [],
  },
  {
    type: 'set_low_voltage_alarm',
    code: 'Z',
    label: 'Low Voltage Alarm',
    description: 'Configure external vehicle battery low-voltage alert',
    category: 'Alerts',
    params: [
      {
        key: 'voltage',
        label: 'Voltage (V)',
        placeholder: '11.5',
        defaultValue: '11.5',
        type: 'text',
      },
    ],
  },
  {
    type: 'query_status',
    code: 'Q',
    label: 'Query Status',
    description:
      'Request device configuration, firmware, and status parameters',
    category: 'Device',
    params: [],
  },
  {
    type: 'set_sleep',
    code: 'S',
    label: 'Sleep Mode',
    description: 'Configure power-saving sleep behavior',
    category: 'Device',
    params: [
      {
        key: 'mode',
        label: 'Mode',
        placeholder: 'time',
        defaultValue: 'time',
        type: 'select',
        options: [
          { value: 'off', label: 'off (Always on)' },
          { value: 'time', label: 'time (Timed sleep)' },
          { value: 'shock', label: 'shock (Shock wake)' },
          { value: 'acc', label: 'acc (ACC wake)' },
          { value: '0', label: '0 (Firmware off)' },
          { value: '1', label: '1 (Firmware time)' },
          { value: '2', label: '2 (Firmware shock)' },
          { value: '3', label: '3 (Firmware deep shock)' },
        ],
      },
    ],
  },
  {
    type: 'set_timezone',
    code: 'I',
    label: 'Set Timezone',
    description: 'Configure device UTC timezone offset (e.g. +0, +1, -5)',
    category: 'Device',
    params: [
      {
        key: 'offset',
        label: 'UTC Offset',
        placeholder: '+0',
        defaultValue: '+0',
        type: 'text',
      },
    ],
  },
  {
    type: 'reboot',
    code: 'R',
    label: 'Reboot Tracker',
    description: 'Remotely restart the GPS tracker',
    category: 'Device',
    danger: true,
    params: [],
  },
  {
    type: 'switch_sms_mode',
    code: 'N',
    label: 'Switch to SMS Mode',
    description:
      'Switch device from GPRS data mode back to SMS mode (disconnects server)',
    category: 'Device',
    danger: true,
    params: [],
  },
  {
    type: 'reset_factory',
    code: 'A',
    label: 'Factory Reset',
    description:
      'Reset device parameters to factory defaults (may disconnect server)',
    category: 'Device',
    danger: true,
    params: [],
  },
];

export interface TrackerPresetCard {
  key: TrackerPresetKey;
  label: string;
  tagline: string;
  specs: string[];
  accentClass: string;
}

export const TRACKER_PRESET_CARDS: TrackerPresetCard[] = [
  {
    key: 'max_tracking',
    label: 'Max Tracking',
    tagline: '10s live updates · Always on · High shock',
    specs: [
      '10s interval',
      'Sleep: off',
      '15° angle',
      'Shock: 1',
      'Guard: 11.8V',
    ],
    accentClass: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  },
  {
    key: 'balanced',
    label: 'Balanced',
    tagline: '30s updates · Shock wake · Standard guard',
    specs: [
      '30s interval',
      'Sleep: shock',
      '30° angle',
      'Shock: 2',
      'Guard: 11.8V',
    ],
    accentClass: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  },
  {
    key: 'battery_friendly',
    label: 'Battery Friendly',
    tagline: '5m updates · Shock sleep · Protects bike 12V',
    specs: [
      '5m interval',
      'Sleep: shock',
      '45° angle',
      'Shock: 2',
      'Guard: 12.0V',
    ],
    accentClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
];

export const COMMAND_STATUS_BADGE_CLASSES: Record<
  ApiCommand['status'],
  string
> = {
  pending: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  sent: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  acked: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  failed: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  cancelled: 'border-zinc-700 bg-zinc-800/70 text-zinc-400',
};

export function buildCommandFramePreview(
  imei: string,
  commandDef: CommandDef,
  paramValues: Record<string, string>,
): string {
  const readParam = (paramKey: string, fallback: string) =>
    paramValues[paramKey]?.trim() || fallback;

  switch (commandDef.type) {
    case 'reset_factory':
      return `**,imei:${imei},A;`;
    case 'locate':
      return `**,imei:${imei},B;`;
    case 'set_interval':
      return `**,imei:${imei},C,${readParam('interval', '030s')};`;
    case 'set_multi_tracking':
      return `**,imei:${imei},D,${readParam('interval', '030s')},${readParam('count', '5').padStart(3, '0')};`;
    case 'clear_alarm':
      return `**,imei:${imei},E;`;
    case 'set_move':
      return `**,imei:${imei},F,${readParam('radiusM', '200').padStart(4, '0')};`;
    case 'set_geofence':
      return `**,imei:${imei},G,${readParam('lat1', '')},${readParam('lon1', '')},${readParam('lat2', '')},${readParam('lon2', '')};`;
    case 'set_overspeed':
      return `**,imei:${imei},H,${readParam('speedKmh', '120').padStart(3, '0')};`;
    case 'set_timezone':
      return `**,imei:${imei},I,${readParam('offset', '+0')};`;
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
    case 'set_angle_upload':
      return `**,imei:${imei},P,${readParam('degrees', '30').padStart(3, '0')};`;
    case 'query_status':
      return `**,imei:${imei},Q;`;
    case 'reboot':
      return `**,imei:${imei},R;`;
    case 'set_sleep':
      return `**,imei:${imei},S,${readParam('mode', 'time')};`;
    case 'set_distance_tracking':
      return `**,imei:${imei},T,${readParam('distanceM', '500').padStart(4, '0')};`;
    case 'voice_monitor':
      return `**,imei:${imei},U;`;
    case 'low_battery_alarm':
      return `**,imei:${imei},V;`;
    case 'set_shock_sensitivity':
      return `**,imei:${imei},W,${readParam('level', '2')};`;
    case 'cancel_tracking':
      return `**,imei:${imei},X;`;
    case 'set_low_voltage_alarm':
      return `**,imei:${imei},Z,${readParam('voltage', '11.5')};`;
  }
}
