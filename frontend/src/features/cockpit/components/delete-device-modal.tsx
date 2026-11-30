'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { VehicleTelemetry } from '@/lib/api';
import { useDeleteDeviceMutation } from '@/lib/api';

interface DeleteDeviceModalProps {
  device: VehicleTelemetry;
  onDeleted: (deviceId: number) => void;
  onClose: () => void;
}

export function DeleteDeviceModal({
  device,
  onDeleted,
  onClose,
}: DeleteDeviceModalProps) {
  const deleteDeviceMutation = useDeleteDeviceMutation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    setErrorMessage(null);
    try {
      await deleteDeviceMutation.mutateAsync(device.id);
      onDeleted(device.id);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to delete vehicle',
      );
    }
  };

  return (
    <ModalShell
      title="Delete Vehicle"
      icon={<Trash2 className="h-4 w-4 text-rose-400" />}
      maxWidthClass="max-w-md"
      borderClass="border-rose-500/40"
      onClose={onClose}
    >
      <p className="mt-3 text-xs leading-relaxed text-zinc-300">
        Unbind and delete <strong>{device.name}</strong> (IMEI{' '}
        <code className="text-rose-300">{device.imei}</code>)? This removes the
        tracker from your account.
      </p>

      {errorMessage && (
        <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {errorMessage}
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={deleteDeviceMutation.isPending}
          onClick={() => void handleConfirmDelete()}
          className="cursor-pointer rounded-lg bg-[#f43f5e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e11d48] disabled:opacity-50"
        >
          {deleteDeviceMutation.isPending ? 'Deleting...' : 'Delete Vehicle'}
        </button>
      </div>
    </ModalShell>
  );
}
