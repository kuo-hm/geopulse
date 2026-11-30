'use client';

import { ShieldAlert } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { VehicleTelemetry } from '@/lib/api';

interface ConfirmCutOilModalProps {
  device: VehicleTelemetry;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmCutOilModal({
  device,
  onConfirm,
  onClose,
}: ConfirmCutOilModalProps) {
  return (
    <ModalShell
      title="Confirm Engine & Fuel Immobilization"
      icon={<ShieldAlert className="h-5 w-5 text-rose-400" />}
      maxWidthClass="max-w-md"
      borderClass="border-rose-500/40"
      onClose={onClose}
    >
      <p className="mt-3 text-xs leading-relaxed text-zinc-300">
        This dispatches Coban{' '}
        <code className="text-rose-300">**,imei:{device.imei},J;</code> to cut
        the fuel/ignition relay on <strong>{device.name}</strong>. Per GPS-311
        safety firmware, relay triggers safely once speed drops below 20 km/h.
      </p>
      <div className="mt-5 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="cursor-pointer rounded-lg bg-[#f43f5e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e11d48]"
        >
          Confirm Cut Oil
        </button>
      </div>
    </ModalShell>
  );
}
