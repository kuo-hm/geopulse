'use client';

import { useState } from 'react';
import { BatteryCharging, CheckCircle2, RefreshCw, Zap } from 'lucide-react';
import type {
  CobanCommandType,
  TrackerPresetKey,
  VehicleTelemetry,
} from '@/lib/api';
import { useApplyPresetMutation } from '@/lib/api';
import { formatReportInterval } from '@/lib/utils/format';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { TRACKER_PRESET_CARDS } from '../command-catalog';

interface PresetsTabProps {
  deviceId: number;
  device: VehicleTelemetry | undefined;
  onSendCommand: (commandType: CobanCommandType) => Promise<void>;
}

export function PresetsTab({
  deviceId,
  device,
  onSendCommand,
}: PresetsTabProps) {
  const applyDeviceSettings = useTelemetryStore(
    (state) => state.applyDeviceSettings,
  );
  const applyPresetMutation = useApplyPresetMutation();
  const [applyingPresetKey, setApplyingPresetKey] =
    useState<TrackerPresetKey | null>(null);
  const [presetFeedback, setPresetFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isQueryingStatus, setIsQueryingStatus] = useState(false);

  const handleApplyPreset = async (presetKey: TrackerPresetKey) => {
    setApplyingPresetKey(presetKey);
    setPresetFeedback(null);
    try {
      const response = await applyPresetMutation.mutateAsync({
        deviceId,
        preset: presetKey,
      });
      applyDeviceSettings(deviceId, {
        activePreset: response.device.activePreset ?? presetKey,
        reportIntervalS: response.device.reportIntervalS ?? 30,
        sleepMode: response.device.sleepMode ?? 'shock',
        angleUploadDeg: response.device.angleUploadDeg ?? 30,
        shockSensitivity: response.device.shockSensitivity ?? 2,
        lowVoltageAlarmV: response.device.lowVoltageAlarmV ?? 11.8,
        distanceTrackingM: response.device.distanceTrackingM ?? null,
        settingsSyncedAt: response.device.settingsSyncedAt ?? null,
      });
      setPresetFeedback({
        kind: 'success',
        text: `Applied "${presetKey.replace('_', ' ')}" (${response.commands.length} commands queued).`,
      });
    } catch (error) {
      setPresetFeedback({
        kind: 'error',
        text:
          error instanceof Error ? error.message : 'Failed to apply preset',
      });
    } finally {
      setApplyingPresetKey(null);
    }
  };

  const handleQueryStatus = async () => {
    setIsQueryingStatus(true);
    try {
      await onSendCommand('query_status');
    } finally {
      setIsQueryingStatus(false);
    }
  };

  return (
    <div className="mt-3 max-h-[430px] space-y-3 overflow-y-auto pr-1">
      <div className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white">
              Active Tracker Settings
            </span>
            <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-cyan-300">
              {(device?.activePreset ?? 'balanced').replace('_', ' ')}
            </span>
          </div>
          <button
            type="button"
            disabled={isQueryingStatus}
            onClick={() => void handleQueryStatus()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-1 text-[11px] text-zinc-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${isQueryingStatus ? 'animate-spin' : ''}`}
            />
            Query [Q]
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
          <div className="rounded-lg border border-zinc-800/80 bg-[#12161e] p-2">
            <div className="text-[10px] text-zinc-500">INTERVAL</div>
            <div className="font-mono-tabular font-semibold text-white">
              {formatReportInterval(device?.reportIntervalS)}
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
              {device?.angleUploadDeg ?? 30}° / L
              {device?.shockSensitivity ?? 2}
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

      <div className="space-y-2">
        {TRACKER_PRESET_CARDS.map((presetCard) => {
          const isActive = device?.activePreset === presetCard.key;
          const isApplying = applyingPresetKey === presetCard.key;
          return (
            <div
              key={presetCard.key}
              className={`rounded-xl border p-3 transition ${
                isActive
                  ? 'border-cyan-500/60 bg-cyan-500/10'
                  : 'border-zinc-800 bg-[#0d1015]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {presetCard.key === 'max_tracking' ? (
                      <Zap className="h-3.5 w-3.5 text-rose-400" />
                    ) : presetCard.key === 'battery_friendly' ? (
                      <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                    )}
                    <span className="text-xs font-bold text-white">
                      {presetCard.label}
                    </span>
                    {isActive && (
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {presetCard.tagline}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {presetCard.specs.map((specText) => (
                      <span
                        key={specText}
                        className="rounded border border-zinc-800 bg-[#141820] px-1.5 py-0.5 text-[10px] text-zinc-300"
                      >
                        {specText}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={applyingPresetKey !== null}
                  onClick={() => void handleApplyPreset(presetCard.key)}
                  className={`shrink-0 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${presetCard.accentClass}`}
                >
                  {isApplying
                    ? 'Applying...'
                    : isActive
                      ? 'Re-apply'
                      : 'Apply'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {presetFeedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            presetFeedback.kind === 'error'
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {presetFeedback.text}
        </div>
      )}
    </div>
  );
}
