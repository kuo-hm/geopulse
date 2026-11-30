'use client';

import { Car, Menu, Plus, X } from 'lucide-react';
import type { VehicleTelemetry } from '@/lib/api';
import { ActiveVehicleCard } from './active-vehicle-card';

interface FleetSidebarProps {
  devices: VehicleTelemetry[];
  activeDevice: VehicleTelemetry | undefined;
  isOpen: boolean;
  onOpenSidebar: () => void;
  onCloseSidebar: () => void;
  onSelectDevice: (deviceId: number) => void;
  onOpenBindModal: () => void;
  onOpenEditModal: () => void;
  onOpenDeleteModal: () => void;
  onOpenFuelModal: () => void;
  onOpenPresetsModal: () => void;
  onOpenMaintenanceModal: () => void;
}

export function FleetSidebar({
  devices,
  activeDevice,
  isOpen,
  onOpenSidebar,
  onCloseSidebar,
  onSelectDevice,
  onOpenBindModal,
  onOpenEditModal,
  onOpenDeleteModal,
  onOpenFuelModal,
  onOpenPresetsModal,
  onOpenMaintenanceModal,
}: FleetSidebarProps) {
  const secondaryDevices = activeDevice
    ? devices.filter((device) => device.id !== activeDevice.id)
    : [];

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpenSidebar}
          className="absolute left-3 top-28 z-20 flex h-9 items-center gap-1.5 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 px-3 text-xs font-medium text-zinc-200 shadow-xl backdrop-blur-xl md:hidden"
          aria-label="Toggle Fleet Sidebar"
        >
          <Menu className="h-4 w-4 text-cyan-400" />
          Fleet
        </button>
      )}

      <aside
        className={`absolute left-3 top-28 z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/88 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-transform duration-200 sm:left-5 sm:top-20 ${
          isOpen ? 'translate-x-0' : '-translate-x-[120%] md:translate-x-0'
        }`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-zinc-300">
            Fleet Sidebar
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenBindModal}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-900/80 px-2 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-zinc-600"
            >
              <Plus className="h-3 w-3 text-emerald-400" />
              Bind IMEI
            </button>
            <button
              type="button"
              onClick={onCloseSidebar}
              aria-label="Close Fleet Sidebar"
              className="text-zinc-500 hover:text-zinc-200 md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {activeDevice ? (
          <ActiveVehicleCard
            device={activeDevice}
            onOpenEdit={onOpenEditModal}
            onOpenDelete={onOpenDeleteModal}
            onOpenFuel={onOpenFuelModal}
            onOpenPresets={onOpenPresetsModal}
            onOpenMaintenance={onOpenMaintenanceModal}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-700/80 bg-[#151a22]/60 p-4 text-center">
            <p className="text-xs text-zinc-400">No trackers bound yet.</p>
            <button
              type="button"
              onClick={onOpenBindModal}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10b981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              <Plus className="h-3.5 w-3.5" />
              Bind IMEI
            </button>
          </div>
        )}

        {secondaryDevices.length > 0 && (
          <div className="mt-2.5 max-h-44 space-y-2 overflow-y-auto">
            {secondaryDevices.map((secondaryVehicle) => (
              <button
                key={secondaryVehicle.id}
                type="button"
                onClick={() => onSelectDevice(secondaryVehicle.id)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-zinc-800/80 bg-[#13171d]/75 px-3 py-2.5 text-left transition hover:border-zinc-700 hover:bg-[#171c24]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800/80 text-zinc-400">
                  <Car className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-zinc-200">
                    {secondaryVehicle.name}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-zinc-500">
                    {secondaryVehicle.online
                      ? `${secondaryVehicle.speedKmh} km/h`
                      : 'Parked'}{' '}
                    &bull; {secondaryVehicle.fuelPct}% fuel
                  </div>
                </div>
                <span
                  className={`h-2 w-2 rounded-full ${
                    secondaryVehicle.online ? 'bg-emerald-400' : 'bg-zinc-600'
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </aside>
    </>
  );
}
