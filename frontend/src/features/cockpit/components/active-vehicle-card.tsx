'use client';

import { Pencil, Trash2, Wrench } from 'lucide-react';
import type { VehicleTelemetry } from '@/lib/api';
import { DEFAULT_VEHICLE_DEFAULTS, useMaintenanceQuery } from '@/lib/api';

interface ActiveVehicleCardProps {
  device: VehicleTelemetry;
  onOpenEdit: () => void;
  onOpenDelete: () => void;
  onOpenFuel: () => void;
  onOpenPresets: () => void;
  onOpenMaintenance: () => void;
}

export function ActiveVehicleCard({
  device,
  onOpenEdit,
  onOpenDelete,
  onOpenFuel,
  onOpenPresets,
  onOpenMaintenance,
}: ActiveVehicleCardProps) {
  const { data: maintenanceSummary } = useMaintenanceQuery(device.id);
  const overdueCount = maintenanceSummary?.overdueCount ?? 0;
  const dueSoonCount = maintenanceSummary?.dueSoonCount ?? 0;

  const consumptionRate =
    device.fuelLPer100Km ?? DEFAULT_VEHICLE_DEFAULTS.fuelLPer100Km;
  const estimatedRangeKm =
    device.fuelRemainingL != null && consumptionRate > 0
      ? Math.round((device.fuelRemainingL / consumptionRate) * 100)
      : null;

  return (
    <div className="rounded-xl border border-zinc-700/70 bg-[#151a22]/90 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-white">
            {device.name}
          </h2>
          <p className="font-mono-tabular mt-0.5 text-[11px] text-zinc-400">
            IMEI {device.imei}
          </p>
          <p className="mt-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
            {device.vehicleType}
            {device.plateNumber ? ` · ${device.plateNumber}` : ''}
            {` · ${Math.round(device.odometerKm ?? 0).toLocaleString()} km`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenEdit}
            title="Edit Vehicle"
            aria-label="Edit Vehicle"
            className="cursor-pointer rounded-md border border-zinc-700/80 bg-zinc-800/70 p-1 text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onOpenDelete}
            title="Delete Vehicle"
            aria-label="Delete Vehicle"
            className="cursor-pointer rounded-md border border-zinc-700/80 bg-zinc-800/70 p-1 text-zinc-300 transition hover:border-rose-500/50 hover:text-rose-300"
          >
            <Trash2 className="h-3 w-3" />
          </button>
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${
              device.online
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-400'
            }`}
          >
            {device.online ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
          <div className="text-[10px] font-medium tracking-wider text-zinc-500">
            SPEED
          </div>
          <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
            {device.speedKmh} km/h
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
          <div className="text-[10px] font-medium tracking-wider text-zinc-500">
            IGNITION
          </div>
          <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
            {device.accOn ? 'ACC ON' : 'ACC OFF'}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
          <div className="text-[10px] font-medium tracking-wider text-zinc-500">
            TRACKER BAT
          </div>
          <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
            {device.batteryPct != null ? `${device.batteryPct}%` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
          <div className="text-[10px] font-medium tracking-wider text-zinc-500">
            BIKE 12V
          </div>
          <div
            className={`font-mono-tabular mt-1 text-sm font-semibold ${
              device.externalPowerConnected === false
                ? 'text-rose-400'
                : 'text-emerald-300'
            }`}
          >
            {device.externalVoltageV != null
              ? `${device.externalVoltageV.toFixed(1)}V`
              : device.externalPowerConnected === false
                ? 'POWER CUT'
                : '12V OK'}
          </div>
          <div className="text-[10px] text-zinc-500">
            Guard &lt; {(device.lowVoltageAlarmV ?? 11.8).toFixed(1)}V
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenFuel}
        className="mt-2.5 w-full cursor-pointer rounded-lg border border-zinc-800 bg-[#0d1015]/85 px-2.5 py-2 text-left transition hover:border-cyan-500/40"
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-zinc-300">
            FUEL ·{' '}
            <span
              className={`font-mono-tabular ${
                device.lowFuelAlertState === 'critical'
                  ? 'text-rose-400'
                  : device.lowFuelAlertState === 'low'
                    ? 'text-amber-300'
                    : 'text-cyan-300'
              }`}
            >
              {device.fuelRemainingL != null
                ? `${device.fuelRemainingL.toFixed(1)}L / ${device.fuelTankCapacityL ?? 15}L (${device.fuelPct}%)`
                : `${device.fuelPct}% · Set tank`}
            </span>
          </span>
          <span className="font-mono-tabular text-[10px] text-zinc-400">
            {estimatedRangeKm != null ? `~${estimatedRangeKm} km` : 'Refill'}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full ${
              device.lowFuelAlertState === 'critical'
                ? 'bg-rose-500'
                : device.lowFuelAlertState === 'low'
                  ? 'bg-amber-400'
                  : 'bg-cyan-400'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, device.fuelPct))}%` }}
          />
        </div>
      </button>

      <button
        type="button"
        onClick={onOpenPresets}
        className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-[#0d1015]/80 px-2.5 py-1.5 text-[11px] transition hover:border-cyan-500/40"
      >
        <span className="font-semibold uppercase tracking-wider text-cyan-300">
          {(device.activePreset ?? 'balanced').replace('_', ' ')}
        </span>
        <span className="font-mono-tabular text-zinc-400">
          {device.reportIntervalS ?? 30}s · {device.sleepMode ?? 'shock'}
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenMaintenance}
        className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-[#0d1015]/80 px-2.5 py-1.5 text-[11px] transition hover:border-cyan-500/40"
      >
        <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
          <Wrench className="h-3.5 w-3.5 text-cyan-400" />
          Maintenance &amp; CU525 Specs
        </span>
        {overdueCount > 0 || dueSoonCount > 0 ? (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
              overdueCount > 0
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {overdueCount > 0 ? `${overdueCount} OVERDUE` : `${dueSoonCount} DUE`}
          </span>
        ) : (
          <span className="font-mono-tabular text-[10px] text-zinc-400">
            {Math.round(device.odometerKm ?? 0).toLocaleString()} km
          </span>
        )}
      </button>
    </div>
  );
}
