'use client';

import { useState } from 'react';
import type {
  CreateMaintenanceItemInput,
  MaintenanceCategory,
} from '@/lib/api';

interface CustomItemFormProps {
  busy: boolean;
  onSubmit: (payload: CreateMaintenanceItemInput) => Promise<void>;
  onCancel: () => void;
  onValidationError: (message: string | null) => void;
}

export function CustomItemForm({
  busy,
  onSubmit,
  onCancel,
  onValidationError,
}: CustomItemFormProps) {
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('other');
  const [intervalKmInput, setIntervalKmInput] = useState('6000');
  const [intervalMonthsInput, setIntervalMonthsInput] = useState('12');
  const [lastServiceKmInput, setLastServiceKmInput] = useState('');

  const handleSave = async () => {
    if (!itemName.trim()) {
      onValidationError('Enter a maintenance item name.');
      return;
    }

    const parsedIntervalKm = intervalKmInput.trim()
      ? Number(intervalKmInput)
      : null;
    const parsedIntervalMonths = intervalMonthsInput.trim()
      ? Number(intervalMonthsInput)
      : null;
    const parsedLastKm = lastServiceKmInput.trim()
      ? Number(lastServiceKmInput)
      : null;

    if (
      (parsedIntervalKm !== null &&
        (!Number.isFinite(parsedIntervalKm) || parsedIntervalKm <= 0)) ||
      (parsedIntervalMonths !== null &&
        (!Number.isFinite(parsedIntervalMonths) || parsedIntervalMonths <= 0))
    ) {
      onValidationError('Intervals must be positive numbers.');
      return;
    }

    if (
      parsedLastKm !== null &&
      (!Number.isFinite(parsedLastKm) || parsedLastKm < 0)
    ) {
      onValidationError('Last service odometer must be 0 or greater.');
      return;
    }

    onValidationError(null);
    await onSubmit({
      name: itemName.trim(),
      category,
      intervalKm: parsedIntervalKm,
      intervalMonths: parsedIntervalMonths,
      lastServiceKm: parsedLastKm,
      lastServiceAt: parsedLastKm !== null ? new Date().toISOString() : null,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#0d1117] p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          value={itemName}
          onChange={(event) => setItemName(event.target.value)}
          placeholder="Item name (e.g. Fork Oil)"
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        <select
          value={category}
          onChange={(event) =>
            setCategory(event.target.value as MaintenanceCategory)
          }
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        >
          <option value="engine">Engine</option>
          <option value="drivetrain">Drivetrain</option>
          <option value="brakes">Brakes</option>
          <option value="fluids">Fluids</option>
          <option value="chassis">Chassis</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <input
          type="number"
          min="1"
          value={intervalKmInput}
          onChange={(event) => setIntervalKmInput(event.target.value)}
          placeholder="Every km"
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          min="1"
          value={intervalMonthsInput}
          onChange={(event) => setIntervalMonthsInput(event.target.value)}
          placeholder="Every months"
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          min="0"
          value={lastServiceKmInput}
          onChange={(event) => setLastServiceKmInput(event.target.value)}
          placeholder="Last done km"
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
        />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSave()}
          className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          Save Item
        </button>
      </div>
    </div>
  );
}
