'use client';

import { useMemo } from 'react';
import { useMaintenanceQuery } from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { MaintenanceWorkspace } from './components/maintenance-workspace';

export function MaintenanceView() {
  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const setActiveDeviceId = useTelemetryStore(
    (state) => state.setActiveDeviceId,
  );

  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const { data: summary } = useMaintenanceQuery(activeDevice?.id);
  const currentOdometerKm =
    summary?.odometerKm ?? activeDevice?.odometerKm ?? 0;

  return (
    <div className="min-h-screen bg-[#080a0f] text-zinc-100">
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-8 pt-28 sm:pt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Maintenance &amp; CU525 Specs
          </h1>
          {devices.length > 0 && (
            <select
              value={activeDevice?.id ?? ''}
              onChange={(event) =>
                setActiveDeviceId(Number(event.target.value))
              }
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100"
            >
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name} (
                  {Math.round(device.odometerKm ?? 0).toLocaleString()} km)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Live Odometer
            </div>
            <div className="font-mono-tabular mt-1 text-2xl font-bold text-cyan-300">
              {currentOdometerKm.toFixed(1)}{' '}
              <span className="text-xs font-normal text-zinc-400">km</span>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Overdue
            </div>
            <div className="font-mono-tabular mt-1 text-2xl font-bold text-rose-400">
              {summary?.overdueCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Due Soon
            </div>
            <div className="font-mono-tabular mt-1 text-2xl font-bold text-amber-300">
              {summary?.dueSoonCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Healthy / OK
            </div>
            <div className="font-mono-tabular mt-1 text-2xl font-bold text-emerald-400">
              {summary?.okCount ?? 0}
            </div>
          </div>
        </div>

        <MaintenanceWorkspace
          deviceId={activeDevice?.id}
          fallbackOdometerKm={activeDevice?.odometerKm ?? 0}
        />
      </main>
    </div>
  );
}
