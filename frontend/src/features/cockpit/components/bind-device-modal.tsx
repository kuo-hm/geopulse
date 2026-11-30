'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { VehicleTelemetry, VehicleType } from '@/lib/api';
import { mapApiDeviceToVehicle, useBindDeviceMutation } from '@/lib/api';

interface BindDeviceModalProps {
  onBound: (vehicle: VehicleTelemetry) => void;
  onClose: () => void;
}

export function BindDeviceModal({ onBound, onClose }: BindDeviceModalProps) {
  const bindDeviceMutation = useBindDeviceMutation();
  const [vehicleName, setVehicleName] = useState('');
  const [imei, setImei] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('car');
  const [plateNumber, setPlateNumber] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!imei.trim() || !vehicleName.trim()) return;
    setErrorMessage(null);

    try {
      const createdDevice = await bindDeviceMutation.mutateAsync({
        imei: imei.trim(),
        name: vehicleName.trim(),
        ...(plateNumber.trim() ? { plateNumber: plateNumber.trim() } : {}),
        vehicleType,
      });
      onBound(mapApiDeviceToVehicle(createdDevice));
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to bind device',
      );
    }
  };

  return (
    <ModalShell
      title="Bind Baanool GPS-311 Tracker"
      icon={<Plus className="h-4 w-4 text-emerald-400" />}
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
            placeholder="Voge CU525"
            className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            15-Digit IMEI
          </label>
          <input
            required
            value={imei}
            onChange={(event) => setImei(event.target.value)}
            placeholder="864290041289311"
            className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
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
              className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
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
              className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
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
            disabled={bindDeviceMutation.isPending}
            className="cursor-pointer rounded-lg bg-[#10b981] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669] disabled:opacity-50"
          >
            {bindDeviceMutation.isPending ? 'Binding...' : 'Bind Device'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
