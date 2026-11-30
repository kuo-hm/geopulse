'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { VehicleTelemetry, VehicleType } from '@/lib/api';
import { mapApiDeviceToVehicle, useUpdateDeviceMutation } from '@/lib/api';

interface EditDeviceModalProps {
  device: VehicleTelemetry;
  onUpdated: (vehicle: VehicleTelemetry) => void;
  onClose: () => void;
}

export function EditDeviceModal({
  device,
  onUpdated,
  onClose,
}: EditDeviceModalProps) {
  const updateDeviceMutation = useUpdateDeviceMutation();
  const [vehicleName, setVehicleName] = useState(device.name);
  const [plateNumber, setPlateNumber] = useState(device.plateNumber ?? '');
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    device.vehicleType ?? 'car',
  );
  const [overspeedInput, setOverspeedInput] = useState(
    device.overspeedKmh ? String(device.overspeedKmh) : '',
  );
  const [odometerInput, setOdometerInput] = useState(
    String(Math.round((device.odometerKm ?? 0) * 10) / 10),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!vehicleName.trim()) return;
    setErrorMessage(null);

    const parsedOverspeed = overspeedInput.trim()
      ? Number(overspeedInput.trim())
      : undefined;
    const parsedOdometer = odometerInput.trim()
      ? Number(odometerInput.trim())
      : undefined;

    if (
      parsedOverspeed !== undefined &&
      (!Number.isFinite(parsedOverspeed) ||
        parsedOverspeed < 10 ||
        parsedOverspeed > 300)
    ) {
      setErrorMessage('Overspeed threshold must be between 10 and 300 km/h.');
      return;
    }

    if (
      parsedOdometer !== undefined &&
      (!Number.isFinite(parsedOdometer) || parsedOdometer < 0)
    ) {
      setErrorMessage('Odometer must be 0 or greater.');
      return;
    }

    try {
      const updatedApiDevice = await updateDeviceMutation.mutateAsync({
        id: device.id,
        payload: {
          name: vehicleName.trim(),
          plateNumber: plateNumber.trim(),
          vehicleType,
          ...(parsedOverspeed !== undefined
            ? { overspeedKmh: Math.round(parsedOverspeed) }
            : {}),
          ...(parsedOdometer !== undefined
            ? { odometerKm: parsedOdometer }
            : {}),
        },
      });
      onUpdated(mapApiDeviceToVehicle(updatedApiDevice, device));
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update vehicle',
      );
    }
  };

  return (
    <ModalShell
      title="Edit Vehicle"
      subtitle={`IMEI ${device.imei}`}
      icon={<Pencil className="h-4 w-4 text-cyan-400" />}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Vehicle Name
          </label>
          <input
            required
            value={vehicleName}
            onChange={(event) => setVehicleName(event.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Vehicle Type
            </label>
            <select
              value={vehicleType}
              onChange={(event) =>
                setVehicleType(event.target.value as VehicleType)
              }
              className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
            >
              <option value="car">Car</option>
              <option value="motorcycle">Motorcycle</option>
              <option value="truck">Truck</option>
              <option value="van">Van</option>
              <option value="asset">Asset</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Plate Number
            </label>
            <input
              value={plateNumber}
              onChange={(event) => setPlateNumber(event.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Overspeed Alert (km/h)
            </label>
            <input
              type="number"
              min={10}
              max={300}
              value={overspeedInput}
              onChange={(event) => setOverspeedInput(event.target.value)}
              placeholder="120"
              className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Current Odometer (km)
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              value={odometerInput}
              onChange={(event) => setOdometerInput(event.target.value)}
              placeholder="12450"
              className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMessage}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={updateDeviceMutation.isPending}
            className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {updateDeviceMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
