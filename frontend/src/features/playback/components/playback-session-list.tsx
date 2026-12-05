'use client';

import {
  Calendar,
  Check,
  Clock,
  Fuel,
  Gauge,
  ListFilter,
  Route,
  X,
} from 'lucide-react';
import type { PlaybackSession, VehicleTelemetry } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format';
import { formatDurationMinutes } from '../playback-utils';

export type PlaybackRangePreset = '24h' | '7d' | '30d' | 'custom';

interface PlaybackSessionListProps {
  isOpen: boolean;
  isLoading: boolean;
  sessions: PlaybackSession[];
  selectedSessionIds: string[];
  sessionColors: Record<string, string>;
  devices: VehicleTelemetry[];
  activeDeviceId: number | undefined;
  rangePreset: PlaybackRangePreset;
  customFromDate: string;
  customToDate: string;
  onSelectRangePreset: (preset: PlaybackRangePreset) => void;
  onChangeCustomFromDate: (date: string) => void;
  onChangeCustomToDate: (date: string) => void;
  onOpen: () => void;
  onClose: () => void;
  onSelectDevice: (deviceId: number) => void;
  onToggleSession: (session: PlaybackSession) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
}

const PRESETS: Array<{ key: PlaybackRangePreset; label: string }> = [
  { key: '24h', label: '24H' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'custom', label: 'Custom' },
];

export function PlaybackSessionList({
  isOpen,
  isLoading,
  sessions,
  selectedSessionIds,
  sessionColors,
  devices,
  activeDeviceId,
  rangePreset,
  customFromDate,
  customToDate,
  onSelectRangePreset,
  onChangeCustomFromDate,
  onChangeCustomToDate,
  onOpen,
  onClose,
  onSelectDevice,
  onToggleSession,
  onSelectAll,
  onClearSelection,
}: PlaybackSessionListProps) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="absolute right-3 top-28 z-20 flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800/85 bg-[#10141a]/90 px-3.5 py-2.5 text-xs font-medium text-zinc-200 shadow-2xl backdrop-blur-xl hover:border-cyan-500/50 hover:text-white sm:right-5 sm:top-20"
      >
        <ListFilter className="h-4 w-4 text-cyan-400" />
        <span>
          Playbacks ({selectedSessionIds.length}/{sessions.length})
        </span>
      </button>
    );
  }

  return (
    <aside className="absolute right-3 top-28 z-20 flex max-h-[calc(100vh-14rem)] w-[calc(100vw-24px)] max-w-sm flex-col rounded-2xl border border-zinc-800/85 bg-[#10141a]/92 shadow-2xl backdrop-blur-xl sm:right-5 sm:top-20">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Playback History</h2>
          <p className="text-[11px] text-zinc-400">
            {isLoading
              ? 'Loading trips...'
              : `${sessions.length} ${sessions.length === 1 ? 'playback' : 'playbacks'} · ${selectedSessionIds.length} on map`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {devices.length > 1 && (
            <select
              aria-label="Select vehicle"
              value={activeDeviceId ?? ''}
              onChange={(event) => onSelectDevice(Number(event.target.value))}
              className="max-w-[130px] rounded-lg border border-zinc-700/80 bg-[#151922] px-2 py-1 text-[11px] text-zinc-200 outline-none focus:border-cyan-500"
            >
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playback list"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Date filter bar */}
      <div className="space-y-2 border-b border-zinc-800/80 px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <div className="flex flex-1 gap-1">
            {PRESETS.map((preset) => {
              const active = rangePreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onSelectRangePreset(preset.key)}
                  className={`flex-1 cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-300'
                      : 'border-zinc-800 bg-[#151922] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-0.5 block text-[10px] uppercase tracking-wider text-zinc-500">
              From
            </span>
            <input
              type="date"
              value={customFromDate}
              max={customToDate}
              onChange={(event) => {
                if (event.target.value) {
                  onChangeCustomFromDate(event.target.value);
                  onSelectRangePreset('custom');
                }
              }}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-lg border border-zinc-800 bg-[#151922] px-2 py-1 text-[11px] text-zinc-200 outline-none focus:border-cyan-500"
            />
          </label>
          <label className="block">
            <span className="mb-0.5 block text-[10px] uppercase tracking-wider text-zinc-500">
              To
            </span>
            <input
              type="date"
              value={customToDate}
              min={customFromDate}
              onChange={(event) => {
                if (event.target.value) {
                  onChangeCustomToDate(event.target.value);
                  onSelectRangePreset('custom');
                }
              }}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-lg border border-zinc-800 bg-[#151922] px-2 py-1 text-[11px] text-zinc-200 outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        {sessions.length > 0 && (
          <div className="flex items-center justify-between pt-0.5 text-[11px]">
            <span className="text-zinc-400">
              Tap playbacks to overlay on map
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSelectAll}
                className="cursor-pointer font-medium text-cyan-400 hover:text-cyan-300"
              >
                Select All
              </button>
              {selectedSessionIds.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="cursor-pointer font-medium text-zinc-400 hover:text-zinc-200"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {!isLoading && sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 p-5 text-center text-xs text-zinc-500">
            No recorded trips in this date range for this vehicle.
          </div>
        ) : (
          sessions.map((session) => {
            const isSelected = selectedSessionIds.includes(session.id);
            const trackColor = sessionColors[session.id] ?? '#22d3ee';
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => onToggleSession(session)}
                className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                    : 'border-zinc-800/80 bg-[#151922]/75 hover:border-zinc-700 hover:bg-[#181d27]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                      style={{
                        borderColor: isSelected ? trackColor : '#3f3f46',
                        backgroundColor: isSelected ? trackColor : 'transparent',
                      }}
                    >
                      {isSelected && (
                        <Check className="h-3 w-3 text-[#090b0f]" strokeWidth={3} />
                      )}
                    </span>
                    <span className="truncate text-xs font-semibold text-white">
                      {session.label}
                    </span>
                  </div>
                  {isSelected && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: trackColor }}
                    />
                  )}
                </div>

                <div className="font-mono-tabular mt-2 space-y-1 text-[11px] text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span className="text-zinc-500">Start:</span>
                    <span className="text-zinc-200">
                      {formatDateTime(session.startAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3 w-3 shrink-0 text-cyan-400" />
                    <span className="text-zinc-500">End:</span>
                    <span className="text-zinc-200">
                      {formatDateTime(session.endAt)}
                    </span>
                  </div>
                </div>

                <div className="font-mono-tabular mt-2.5 space-y-1 border-t border-zinc-800/70 pt-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Route className="h-3 w-3" />
                      {session.distanceKm.toFixed(1)} km
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-300">
                      <Clock className="h-3 w-3 text-zinc-400" />
                      {formatDurationMinutes(session.durationMin)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Fuel className="h-3 w-3" />
                      {session.fuelConsumedL.toFixed(1)} L
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <Gauge className="h-3 w-3 text-cyan-400" />
                    <span>Avg {Math.round(session.avgSpeedKmh)} km/h</span>
                    <span className="text-zinc-600">&bull;</span>
                    <span>Max {Math.round(session.maxSpeedKmh)} km/h</span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
