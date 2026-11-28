import type { CobanCommandType, TrackerPresetKey } from './api';

export interface TrackerPresetDef {
  key: TrackerPresetKey;
  label: string;
  tagline: string;
  specs: string[];
}

export const TRACKER_PRESETS: TrackerPresetDef[] = [
  {
    key: 'max_tracking',
    label: 'Max Tracking',
    tagline: '10s live updates · Always active · High shock alert',
    specs: ['10s interval', 'Sleep: off', '15° angle', 'Shock: 1', '11.8V guard'],
  },
  {
    key: 'balanced',
    label: 'Balanced',
    tagline: '30s updates · Shock wake · Standard anti-theft',
    specs: ['30s interval', 'Sleep: shock', '30° angle', 'Shock: 2', '11.8V guard'],
  },
  {
    key: 'battery_friendly',
    label: 'Battery Friendly',
    tagline: '5m updates · Shock sleep · Protects bike 12V battery',
    specs: ['5m interval', 'Sleep: shock', '45° angle', 'Shock: 2', '12.0V guard'],
  },
];

export interface CommandParamDef {
  key: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  type: 'text' | 'number' | 'select';
  options?: { value: string; label: string }[];
}

export interface CommandDef {
  type: CobanCommandType;
  code: string;
  label: string;
  description: string;
  category: 'Tracking' | 'Security' | 'Alerts' | 'Device';
  danger?: boolean;
  params: CommandParamDef[];
}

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
    description: 'Start continuous tracking at fixed time intervals (e.g. 030s, 005m)',
    category: 'Tracking',
    params: [
      { key: 'interval', label: 'Interval', placeholder: '030s', defaultValue: '030s', type: 'text' },
    ],
  },
  {
    type: 'set_multi_tracking',
    code: 'D',
    label: 'Multi Tracking',
    description: 'Send a fixed count of location updates at a given interval',
    category: 'Tracking',
    params: [
      { key: 'interval', label: 'Interval', placeholder: '030s', defaultValue: '030s', type: 'text' },
      { key: 'count', label: 'Count (1-999)', placeholder: '5', defaultValue: '5', type: 'number' },
    ],
  },
  {
    type: 'set_distance_tracking',
    code: 'T',
    label: 'Distance Tracking',
    description: 'Upload location automatically every X meters traveled',
    category: 'Tracking',
    params: [
      { key: 'distanceM', label: 'Distance (m)', placeholder: '500', defaultValue: '500', type: 'number' },
    ],
  },
  {
    type: 'set_angle_upload',
    code: 'P',
    label: 'Angle Upload',
    description: 'Upload location when heading changes by degrees (1-180)',
    category: 'Tracking',
    params: [
      { key: 'degrees', label: 'Degrees (1-180)', placeholder: '30', defaultValue: '30', type: 'number' },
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
    label: 'Enable Alarm',
    description: 'Enable vehicle security, door, and ignition alarms',
    category: 'Security',
    params: [],
  },
  {
    type: 'disarm',
    code: 'M',
    label: 'Disable Alarm',
    description: 'Disable vehicle security alarms',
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
      { key: 'radiusM', label: 'Radius (m)', placeholder: '200', defaultValue: '200', type: 'number' },
    ],
  },
  {
    type: 'set_geofence',
    code: 'G',
    label: 'Hardware Geofence',
    description: 'Set rectangular geofence (NMEA DDMM.MMMM[N/S], DDDMM.MMMM[E/W])',
    category: 'Alerts',
    params: [
      { key: 'lat1', label: 'Lat 1', placeholder: '3350.0000N', defaultValue: '3350.0000N', type: 'text' },
      { key: 'lon1', label: 'Lon 1', placeholder: '00658.0000W', defaultValue: '00658.0000W', type: 'text' },
      { key: 'lat2', label: 'Lat 2', placeholder: '3355.0000N', defaultValue: '3355.0000N', type: 'text' },
      { key: 'lon2', label: 'Lon 2', placeholder: '00654.0000W', defaultValue: '00654.0000W', type: 'text' },
    ],
  },
  {
    type: 'set_overspeed',
    code: 'H',
    label: 'Overspeed Limit',
    description: 'Trigger overspeed alarm above threshold (km/h)',
    category: 'Alerts',
    params: [
      { key: 'speedKmh', label: 'Speed (km/h)', placeholder: '120', defaultValue: '120', type: 'number' },
    ],
  },
  {
    type: 'low_battery_alarm',
    code: 'V',
    label: 'Low Battery Alarm',
    description: 'Enable or disable internal backup battery alarm',
    category: 'Alerts',
    params: [
      {
        key: 'enabled',
        label: 'State',
        placeholder: 'true',
        defaultValue: 'true',
        type: 'select',
        options: [
          { value: 'true', label: 'Enabled' },
          { value: 'false', label: 'Disabled' },
        ],
      },
    ],
  },
  {
    type: 'set_shock_sensitivity',
    code: 'W',
    label: 'Shock Sensitivity',
    description: 'Set vibration/shock sensor sensitivity (1=high, 3=low)',
    category: 'Alerts',
    params: [
      {
        key: 'level',
        label: 'Sensitivity',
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
    type: 'set_low_voltage_alarm',
    code: 'Z',
    label: 'Low Voltage Alarm',
    description: 'Alert when vehicle battery drops below voltage threshold',
    category: 'Alerts',
    params: [
      { key: 'voltage', label: 'Voltage (V)', placeholder: '11.8', defaultValue: '11.8', type: 'text' },
    ],
  },
  {
    type: 'query_status',
    code: 'Q',
    label: 'Query Status',
    description: 'Request full tracker diagnostic & sensor status',
    category: 'Device',
    params: [],
  },
  {
    type: 'set_timezone',
    code: 'I',
    label: 'Set Timezone',
    description: 'Configure tracker UTC offset (e.g. +0, +1, -5)',
    category: 'Device',
    params: [
      { key: 'offset', label: 'UTC Offset', placeholder: '+0', defaultValue: '+0', type: 'text' },
    ],
  },
  {
    type: 'set_sleep',
    code: 'S',
    label: 'Sleep Mode',
    description: 'Configure power-saving sleep mode',
    category: 'Device',
    params: [
      {
        key: 'mode',
        label: 'Mode',
        placeholder: 'shock',
        defaultValue: 'shock',
        type: 'select',
        options: [
          { value: 'off', label: 'Off (Always Active)' },
          { value: 'time', label: 'Time Sleep' },
          { value: 'shock', label: 'Shock Sensor Sleep' },
          { value: 'acc', label: 'ACC Wake Sleep' },
        ],
      },
    ],
  },
  {
    type: 'switch_sms_mode',
    code: 'N',
    label: 'Switch SMS Mode',
    description: 'Switch tracker from GPRS TCP mode back to SMS mode',
    category: 'Device',
    params: [],
  },
  {
    type: 'reboot',
    code: 'R',
    label: 'Reboot Tracker',
    description: 'Soft-restart GSM & GPS modules on tracker',
    category: 'Device',
    params: [],
  },
  {
    type: 'reset_factory',
    code: 'A',
    label: 'Factory Reset',
    description: 'Reset tracker to factory defaults (clears config)',
    category: 'Device',
    danger: true,
    params: [],
  },
];

export const COMMAND_CATEGORIES: CommandDef['category'][] = [
  'Tracking',
  'Security',
  'Alerts',
  'Device',
];
