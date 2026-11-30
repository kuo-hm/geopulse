'use client';

import {
  ChevronRight,
  Clock,
  Fuel,
  ListFilter,
  Route,
  X,
} from 'lucide-react';
import type { PlaybackSession, VehicleTelemetry } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format';

interface PlaybackSessionListProps {
  isOpen: boolean;
  isLoading: boolean;
  sessions: PlaybackSession[];
  selectedSessionId: string | undefined;
  devices: VehicleTelemetry[];
  activeDeviceId: number | undefined;
  onOpen: () => void;
  onClose: () => void;
  onSelectDevice: (deviceId: number) => void;
  onSelectSession: (session: PlaybackSession) => void;
}

export function PlaybackSessionList({
  isOpen,
  isLoading,
  sessions,
  selectedSessionId,
  devices,
  activeDeviceId,
  onOpen,
  onClose,
  onSelectDevice,
  onSelectSession,
}: PlaybackSessionListProps) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="absolute right-3 top-28 z-20 flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800/85 bg-[#10141a]/90 px-3.5 py-2.5 text-xs font-medium text-zinc-200 shadow-2xl backdrop-blur-xl hover:border-cyan-500/50 hover:text-white sm:right-5 sm:top-20"
      >
        <ListFilter className="h-4 w-4 text-cyan-400" />
        <span>Playbacks ({sessions.length})</span>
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
              : `${sessions.length} ${sessions.length === 1 ? 'playback' : 'playbacks'} available`}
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

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {!isLoading && sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 p-5 text-center text-xs text-zinc-500">
            No recorded trips in the last 30 days for this vehicle.
          </div>
        ) : (
          sessions.map((session) => {
            const isSelected = session.id === selectedSessionId;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => onSelectSession(session)}
                className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                    : 'border-zinc-800/80 bg-[#151922]/75 hover:border-zinc-700 hover:bg-[#181d27]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-white">
                    {session.label}
                  </span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isSelected ? 'text-cyan-400' : 'text-zinc-500'
                    }`}
                  />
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

                <div className="font-mono-tabular mt-2.5 flex items-center gap-3 border-t border-zinc-800/70 pt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Route className="h-3 w-3" />
                    {session.distanceKm.toFixed(1)} km
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Fuel className="h-3 w-3" />
                    {session.fuelConsumedL.toFixed(1)} L consumed
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
