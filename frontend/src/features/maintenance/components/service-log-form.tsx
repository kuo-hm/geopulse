'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import type {
  ApiMaintenanceItem,
  LogMaintenanceServiceInput,
} from '@/lib/api';

interface ServiceLogFormProps {
  item: ApiMaintenanceItem;
  defaultOdometerKm: number;
  busy: boolean;
  onSubmit: (payload: LogMaintenanceServiceInput) => Promise<void>;
  onCancel: () => void;
  onValidationError: (message: string | null) => void;
}

export function ServiceLogForm({
  item,
  defaultOdometerKm,
  busy,
  onSubmit,
  onCancel,
  onValidationError,
}: ServiceLogFormProps) {
  const [odometerInput, setOdometerInput] = useState(() =>
    String(Math.round(defaultOdometerKm * 10) / 10),
  );
  const [serviceDateInput, setServiceDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [costInput, setCostInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  const handleSave = async () => {
    const parsedOdometer = Number(odometerInput);
    if (!Number.isFinite(parsedOdometer) || parsedOdometer < 0) {
      onValidationError('Enter a valid odometer km value.');
      return;
    }

    const parsedCost = costInput.trim() ? Number(costInput) : undefined;
    if (
      parsedCost !== undefined &&
      (!Number.isFinite(parsedCost) || parsedCost < 0)
    ) {
      onValidationError('Cost must be a non-negative number.');
      return;
    }

    onValidationError(null);
    const serviceAtIso = new Date(`${serviceDateInput}T12:00:00Z`).toISOString();
    await onSubmit({
      serviceKm: parsedOdometer,
      serviceAt: serviceAtIso,
      ...(parsedCost !== undefined ? { cost: parsedCost } : {}),
      ...(notesInput.trim() ? { notes: notesInput.trim() } : {}),
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-cyan-200">
          Log / Set Last Service: {item.name}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-200"
        >
          Close
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="text-[11px] text-zinc-400">Odometer (km)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={odometerInput}
            onChange={(event) => setOdometerInput(event.target.value)}
            className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="text-[11px] text-zinc-400">Date Done</label>
          <input
            type="date"
            value={serviceDateInput}
            onChange={(event) => setServiceDateInput(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="text-[11px] text-zinc-400">Cost (optional)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={costInput}
            onChange={(event) => setCostInput(event.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          value={notesInput}
          onChange={(event) => setNotesInput(event.target.value)}
          placeholder="Notes (e.g. Motul 7100 10W-40 + OEM filter)"
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSave()}
          className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          Save
        </button>
      </div>
    </div>
  );
}
