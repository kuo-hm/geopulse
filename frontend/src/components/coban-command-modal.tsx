'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  History,
  RefreshCw,
  Send,
  Sliders,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  api,
  type ApiCommand,
  type CobanCommandType,
  type TrackerPresetKey,
} from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';

interface CommandParamDef {
  key: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  type: 'text' | 'number' | 'select';
  options?: { value: string; label: string }[];
}

interface CommandDef {
  type: CobanCommandType;
  code: string;
  label: string;
  description: string;
  category: 'Tracking' | 'Security' | 'Alerts' | 'Device';
  danger?: boolean;
  params: CommandParamDef[];
}

const COBAN_COMMANDS: CommandDef[] = [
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
      { key: 'lat1', label: 'Lat 1', placeholder: '3401.2345N', defaultValue: '3401.2345N', type: 'text' },
      { key: 'lon1', label: 'Lon 1', placeholder: '00650.1234W', defaultValue: '00650.1234W', type: 'text' },
      { key: 'lat2', label: 'Lat 2', placeholder: '3402.2345N', defaultValue: '3402.2345N', type: 'text' },
      { key: 'lon2', label: 'Lon 2', placeholder: '00649.1234W', defaultValue: '00649.1234W', type: 'text' },
    ],
  },
  {
    type: 'set_overspeed',
    code: 'H',
    label: 'Overspeed Threshold',
    description: 'Set maximum speed threshold alert (km/h)',
    category: 'Alerts',
    params: [
      { key: 'speedKmh', label: 'Speed (km/h)', placeholder: '120', defaultValue: '120', type: 'number' },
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
      { key: 'voltage', label: 'Voltage (V)', placeholder: '11.5', defaultValue: '11.5', type: 'text' },
    ],
  },
  {
    type: 'query_status',
    code: 'Q',
    label: 'Query Status',
    description: 'Request device configuration, firmware, and status parameters',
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
      { key: 'offset', label: 'UTC Offset', placeholder: '+0', defaultValue: '+0', type: 'text' },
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
    description: 'Switch device from GPRS data mode back to SMS mode (disconnects server)',
    category: 'Device',
    danger: true,
    params: [],
  },
  {
    type: 'reset_factory',
    code: 'A',
    label: 'Factory Reset',
    description: 'Reset device parameters to factory defaults (may disconnect server)',
    category: 'Device',
    danger: true,
    params: [],
  },
];

function buildPreview(imei: string, cmd: CommandDef, values: Record<string, string>): string {
  const v = (k: string, fb: string) => values[k]?.trim() || fb;
  switch (cmd.type) {
    case 'reset_factory':
      return `**,imei:${imei},A;`;
    case 'locate':
      return `**,imei:${imei},B;`;
    case 'set_interval':
      return `**,imei:${imei},C,${v('interval', '030s')};`;
    case 'set_multi_tracking':
      return `**,imei:${imei},D,${v('interval', '030s')},${v('count', '5').padStart(3, '0')};`;
    case 'clear_alarm':
      return `**,imei:${imei},E;`;
    case 'set_move':
      return `**,imei:${imei},F,${v('radiusM', '200').padStart(4, '0')};`;
    case 'set_geofence':
      return `**,imei:${imei},G,${v('lat1', '')},${v('lon1', '')},${v('lat2', '')},${v('lon2', '')};`;
    case 'set_overspeed':
      return `**,imei:${imei},H,${v('speedKmh', '120').padStart(3, '0')};`;
    case 'set_timezone':
      return `**,imei:${imei},I,${v('offset', '+0')};`;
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
      return `**,imei:${imei},P,${v('degrees', '30').padStart(3, '0')};`;
    case 'query_status':
      return `**,imei:${imei},Q;`;
    case 'reboot':
      return `**,imei:${imei},R;`;
    case 'set_sleep':
      return `**,imei:${imei},S,${v('mode', 'time')};`;
    case 'set_distance_tracking':
      return `**,imei:${imei},T,${v('distanceM', '500').padStart(4, '0')};`;
    case 'voice_monitor':
      return `**,imei:${imei},U;`;
    case 'low_battery_alarm':
      return `**,imei:${imei},V;`;
    case 'set_shock_sensitivity':
      return `**,imei:${imei},W,${v('level', '2')};`;
    case 'cancel_tracking':
      return `**,imei:${imei},X;`;
    case 'set_low_voltage_alarm':
      return `**,imei:${imei},Z,${v('voltage', '11.5')};`;
  }
}

interface CobanCommandModalProps {
  deviceId: number;
  deviceName: string;
  imei: string;
  initialTab?: 'presets' | 'send' | 'history';
  onClose: () => void;
  onSend: (commandType: CobanCommandType, params?: Record<string, unknown>) => Promise<void>;
}

const PRESET_CARDS: {
  key: TrackerPresetKey;
  label: string;
  tagline: string;
  specs: string[];
  accent: string;
}[] = [
  {
    key: 'max_tracking',
    label: 'Max Tracking',
    tagline: '10s live updates · Always on · High shock',
    specs: ['10s interval', 'Sleep: off', '15° angle', 'Shock: 1', 'Guard: 11.8V'],
    accent: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  },
  {
    key: 'balanced',
    label: 'Balanced',
    tagline: '30s updates · Shock wake · Standard guard',
    specs: ['30s interval', 'Sleep: shock', '30° angle', 'Shock: 2', 'Guard: 11.8V'],
    accent: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  },
  {
    key: 'battery_friendly',
    label: 'Battery Friendly',
    tagline: '5m updates · Shock sleep · Protects bike 12V',
    specs: ['5m interval', 'Sleep: shock', '45° angle', 'Shock: 2', 'Guard: 12.0V'],
    accent: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
];

function formatIntervalLabel(seconds: number | null | undefined): string {
  const s = seconds ?? 30;
  if (s >= 3600 && s % 3600 === 0) return `${s / 3600}h`;
  if (s >= 60 && s % 60 === 0) return `${s / 60}m`;
  return `${s}s`;
}

const STATUS_BADGE: Record<ApiCommand['status'], string> = {
  pending: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  sent: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  acked: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  failed: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  cancelled: 'border-zinc-700 bg-zinc-800/70 text-zinc-400',
};

export function CobanCommandModal({
  deviceId,
  deviceName,
  imei,
  initialTab = 'presets',
  onClose,
  onSend,
}: CobanCommandModalProps) {
  const { devices, lastReceivedEvent, applyDeviceSettings } = useTelemetryStore();
  const device = useMemo(() => devices.find((d) => d.id === deviceId), [devices, deviceId]);
  const [tab, setTab] = useState<'presets' | 'send' | 'history'>(initialTab);
  const [selectedType, setSelectedType] = useState<CobanCommandType>('query_status');
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [applyingPreset, setApplyingPreset] = useState<TrackerPresetKey | null>(null);
  const [presetMessage, setPresetMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<ApiCommand[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [busyCmdId, setBusyCmdId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (tab !== 'history') return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [tab]);

  const loadHistory = useCallback(() => {
    setLoadingHistory(true);
    api
      .listCommands(deviceId, 50)
      .then((res) => setHistory(res.items ?? []))
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [deviceId]);

  useEffect(() => {
    if (tab === 'history') {
      loadHistory();
    }
  }, [tab, loadHistory, lastReceivedEvent?.at]);

  const selected = useMemo(
    () => COBAN_COMMANDS.find((c) => c.type === selectedType) ?? COBAN_COMMANDS[0],
    [selectedType],
  );

  const selectCommand = (cmd: CommandDef) => {
    setSelectedType(cmd.type);
    const defaults: Record<string, string> = {};
    for (const p of cmd.params) {
      defaults[p.key] = p.defaultValue;
    }
    setParamValues(defaults);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      let params: Record<string, unknown> | undefined;
      if (selected.params.length > 0) {
        params = {};
        for (const p of selected.params) {
          const raw = (paramValues[p.key] ?? p.defaultValue).trim();
          params[p.key] = p.type === 'number' ? Number(raw) : raw;
        }
      }
      await onSend(selected.type, params);
      setTab('history');
      loadHistory();
    } finally {
      setSending(false);
    }
  };

  const handleApplyPreset = async (presetKey: TrackerPresetKey) => {
    setApplyingPreset(presetKey);
    setPresetMessage(null);
    try {
      const res = await api.applyPreset(deviceId, presetKey);
      applyDeviceSettings(deviceId, {
        activePreset: res.device.activePreset ?? presetKey,
        reportIntervalS: res.device.reportIntervalS ?? 30,
        sleepMode: res.device.sleepMode ?? 'shock',
        angleUploadDeg: res.device.angleUploadDeg ?? 30,
        shockSensitivity: res.device.shockSensitivity ?? 2,
        lowVoltageAlarmV: res.device.lowVoltageAlarmV ?? 11.8,
        distanceTrackingM: res.device.distanceTrackingM ?? null,
        settingsSyncedAt: res.device.settingsSyncedAt ?? null,
      });
      setPresetMessage(`Applied "${presetKey.replace('_', ' ')}" (${res.commands.length} commands queued).`);
      loadHistory();
    } catch (err) {
      setPresetMessage(err instanceof Error ? err.message : 'Failed to apply preset');
    } finally {
      setApplyingPreset(null);
    }
  };

  const handleRetryCommand = async (commandId: number) => {
    setBusyCmdId(commandId);
    try {
      await api.retryCommand(deviceId, commandId);
      loadHistory();
    } finally {
      setBusyCmdId(null);
    }
  };

  const handleCancelCommand = async (commandId: number) => {
    setBusyCmdId(commandId);
    try {
      await api.cancelCommand(deviceId, commandId);
      loadHistory();
    } finally {
      setBusyCmdId(null);
    }
  };

  const preview = buildPreview(imei, selected, paramValues);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#12151c] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Coban GPS-311 Command Console</h3>
              <p className="text-[11px] text-zinc-400">
                {deviceName} &bull; <span className="font-mono-tabular">{imei}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('presets')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === 'presets'
                  ? 'border border-cyan-500/35 bg-cyan-500/15 text-cyan-300'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Presets &amp; Settings
            </button>
            <button
              type="button"
              onClick={() => setTab('send')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === 'send'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              Send Command
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === 'history'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              History ({history.length})
            </button>
          </div>
          {tab === 'history' && (
            <button
              type="button"
              onClick={loadHistory}
              disabled={loadingHistory}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loadingHistory ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>

        {tab === 'presets' ? (
          <div className="mt-3 max-h-[430px] space-y-3 overflow-y-auto pr-1">
            {/* Active Tracker Settings Summary */}
            <div className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">Active Tracker Settings</span>
                  <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-cyan-300">
                    {(device?.activePreset ?? 'balanced').replace('_', ' ')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void onSend('query_status')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-1 text-[11px] text-zinc-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Query [Q]
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">INTERVAL</div>
                  <div className="font-mono-tabular font-semibold text-white">
                    {formatIntervalLabel(device?.reportIntervalS)}
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">SLEEP</div>
                  <div className="font-mono-tabular font-semibold uppercase text-white">
                    {device?.sleepMode ?? 'shock'}
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">ANGLE / SHOCK</div>
                  <div className="font-mono-tabular font-semibold text-white">
                    {device?.angleUploadDeg ?? 30}° / L{device?.shockSensitivity ?? 2}
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">OVERSPEED</div>
                  <div className="font-mono-tabular font-semibold text-white">
                    {device?.overspeedKmh ?? 120} km/h
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">TRACKER BAT</div>
                  <div className="font-mono-tabular font-semibold text-white">
                    {device?.batteryPct != null ? `${device.batteryPct}%` : '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
                  <div className="text-[10px] text-zinc-500">BIKE 12V</div>
                  <div
                    className={`font-mono-tabular font-semibold ${
                      device?.externalPowerConnected === false
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }`}
                  >
                    {device?.externalVoltageV != null
                      ? `${device.externalVoltageV.toFixed(1)}V`
                      : device?.externalPowerConnected === false
                        ? 'POWER CUT'
                        : `OK (<${(device?.lowVoltageAlarmV ?? 11.8).toFixed(1)}V)`}
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-400">
                <span>
                  Sync:{' '}
                  {device?.settingsSyncedAt
                    ? `ACKed ${new Date(device.settingsSyncedAt).toLocaleTimeString()}`
                    : 'Awaiting tracker ACK'}
                </span>
                {device?.lastStatusAt && (
                  <span className="font-mono-tabular">
                    Q-Status: {new Date(device.lastStatusAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
              {device?.lastStatusRaw && (
                <code className="font-mono-tabular mt-1.5 block break-all rounded bg-zinc-900/90 px-2 py-1 text-[10px] text-zinc-300">
                  {device.lastStatusRaw}
                </code>
              )}
            </div>

            {/* 3 Built-in Presets */}
            <div className="space-y-2">
              {PRESET_CARDS.map((p) => {
                const isActive = device?.activePreset === p.key;
                const isApplying = applyingPreset === p.key;
                return (
                  <div
                    key={p.key}
                    className={`rounded-xl border p-3 transition ${
                      isActive
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-zinc-800 bg-[#0d1015]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          {p.key === 'max_tracking' ? (
                            <Zap className="h-3.5 w-3.5 text-rose-400" />
                          ) : p.key === 'battery_friendly' ? (
                            <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                          )}
                          <span className="text-xs font-bold text-white">{p.label}</span>
                          {isActive && (
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-400">{p.tagline}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {p.specs.map((spec) => (
                            <span
                              key={spec}
                              className="rounded border border-zinc-800 bg-[#141820] px-1.5 py-0.5 text-[10px] text-zinc-300"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={applyingPreset !== null}
                        onClick={() => void handleApplyPreset(p.key)}
                        className={`shrink-0 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${p.accent}`}
                      >
                        {isApplying ? 'Applying...' : isActive ? 'Re-apply' : 'Apply'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {presetMessage && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {presetMessage}
              </div>
            )}
          </div>
        ) : tab === 'send' ? (
          <form onSubmit={handleSubmit}>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Command (A–Z)
            </label>
            <select
              value={selected.type}
              onChange={(e) => {
                const next = COBAN_COMMANDS.find((c) => c.type === e.target.value);
                if (next) selectCommand(next);
              }}
              className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            >
              {(['Tracking', 'Security', 'Alerts', 'Device'] as const).map((cat) => (
                <optgroup key={cat} label={cat}>
                  {COBAN_COMMANDS.filter((c) => c.category === cat).map((c) => (
                    <option key={c.type} value={c.type}>
                      [{c.code}] {c.label} ({c.type})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-zinc-400">{selected.description}</p>
          </div>

          {selected.params.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {selected.params.map((p) => (
                <div key={p.key}>
                  <label className="mb-1 block text-xs text-zinc-400">{p.label}</label>
                  {p.type === 'select' && p.options ? (
                    <select
                      value={paramValues[p.key] ?? p.defaultValue}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    >
                      {p.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      type={p.type}
                      value={paramValues[p.key] ?? p.defaultValue}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }))
                      }
                      placeholder={p.placeholder}
                      className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="rounded-lg border border-zinc-800 bg-[#0d1015] px-3 py-2">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Downlink Frame
            </div>
            <code className="font-mono-tabular mt-0.5 block break-all text-xs text-emerald-300">
              {preview}
            </code>
          </div>

          {selected.danger && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                High-impact command ({selected.code}). Verify parameters before dispatching.
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
              selected.danger
                ? 'bg-[#f43f5e] hover:bg-[#e11d48]'
                : 'bg-[#10b981] hover:bg-[#059669]'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : `Send [${selected.code}]`}
          </button>
        </div>
      </form>
        ) : (
          <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-1">
            {loadingHistory && history.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">Loading command history...</div>
            ) : history.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No commands sent to this device yet.
              </div>
            ) : (
              history.map((item) => {
                const remainingSec = item.expiresAt
                  ? Math.max(0, Math.ceil((new Date(item.expiresAt).getTime() - nowMs) / 1000))
                  : null;
                return (
                <div
                  key={item.id}
                  className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        #{item.id} {item.commandType}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyCmdId === item.id}
                          onClick={() => void handleCancelCommand(item.id)}
                          className="cursor-pointer rounded border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                      {(item.status === 'failed' || item.status === 'cancelled') && (
                        <button
                          type="button"
                          disabled={busyCmdId === item.id}
                          onClick={() => void handleRetryCommand(item.id)}
                          className="cursor-pointer rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                        >
                          Retry
                        </button>
                      )}
                      <span className="font-mono-tabular text-[11px] text-zinc-500">
                        {new Date(item.sentAt ?? item.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[11px] text-zinc-400">
                    <span className="text-zinc-500">Sent:</span>{' '}
                    <code className="font-mono-tabular text-zinc-200">{item.rawCommand}</code>
                  </div>
                  {item.status === 'sent' && remainingSec !== null && (
                    <div className="mt-1 text-[11px] text-cyan-300/90">
                      {remainingSec > 0
                        ? `Waiting for tracker ACK · ${remainingSec}s left`
                        : 'ACK window expired · finalizing timeout...'}
                    </div>
                  )}
                  {item.status === 'pending' && (
                    <div className="mt-1 text-[11px] text-amber-300/90">
                      {item.dispatchedAt
                        ? `Dispatching to TCP gateway${remainingSec != null ? ` · ${remainingSec}s` : ''}...`
                        : 'Queued (device offline — sends on reconnect)'}
                    </div>
                  )}
                  {item.responsePayload && (
                    <div className="mt-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200">
                      <span className="text-emerald-400">Response:</span>{' '}
                      <code className="font-mono-tabular break-all">{item.responsePayload}</code>
                      {item.ackedAt && (
                        <span className="ml-2 text-[10px] text-emerald-400/80">
                          ({new Date(item.ackedAt).toLocaleTimeString()})
                        </span>
                      )}
                    </div>
                  )}
                  {item.errorMsg && (
                    <div className="mt-1 rounded-md border border-rose-500/25 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300">
                      {item.status === 'cancelled' ? item.errorMsg : `Error: ${item.errorMsg}`}
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>
        )}
    </div>
    </div>
  );
}
