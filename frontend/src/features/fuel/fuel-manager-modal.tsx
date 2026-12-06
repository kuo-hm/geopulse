'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Fuel, Gauge, History, Sparkles } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type {
  FuelEventType,
  FuelProfileKey,
  VehicleTelemetry,
} from '@/lib/api';
import {
  DEFAULT_VEHICLE_DEFAULTS,
  useFuelLogsQuery,
  useLogFuelMutation,
  useUpdateDeviceMutation,
} from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';

interface FuelManagerModalProps {
  device: VehicleTelemetry;
  onClose: () => void;
}

export function FuelManagerModal({ device, onClose }: FuelManagerModalProps) {
  const applyDeviceSettings = useTelemetryStore(
    (state) => state.applyDeviceSettings,
  );

  const [eventMode, setEventMode] = useState<FuelEventType>('add_liters');
  const [litersInput, setLitersInput] = useState('5');
  const [totalCostInput, setTotalCostInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const [fuelProfile, setFuelProfile] = useState<FuelProfileKey>(
    device.fuelProfile ?? DEFAULT_VEHICLE_DEFAULTS.fuelProfile,
  );
  const [tankCapacityInput, setTankCapacityInput] = useState(
    String(
      device.fuelTankCapacityL ?? DEFAULT_VEHICLE_DEFAULTS.tankCapacityLiters,
    ),
  );
  const [consumptionInput, setConsumptionInput] = useState(
    String(device.fuelLPer100Km ?? DEFAULT_VEHICLE_DEFAULTS.fuelLPer100Km),
  );
  const [lowThresholdInput, setLowThresholdInput] = useState(
    String(
      device.lowFuelThresholdPct ??
        DEFAULT_VEHICLE_DEFAULTS.lowFuelThresholdPct,
    ),
  );
  const [riderCargoKgInput, setRiderCargoKgInput] = useState(
    String(device.riderCargoKg ?? DEFAULT_VEHICLE_DEFAULTS.riderCargoKg),
  );
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data: fuelLogsResponse } = useFuelLogsQuery(device.id, 15);
  const fuelLogs = fuelLogsResponse?.items ?? [];

  const logFuelMutation = useLogFuelMutation();
  const updateDeviceMutation = useUpdateDeviceMutation();

  const tankCapacityLiters =
    device.fuelTankCapacityL ?? DEFAULT_VEHICLE_DEFAULTS.tankCapacityLiters;
  const remainingLiters =
    device.fuelRemainingL ??
    Number((((device.fuelPct ?? 0) / 100) * tankCapacityLiters).toFixed(1));
  const consumptionLPer100Km =
    device.fuelLPer100Km ?? DEFAULT_VEHICLE_DEFAULTS.fuelLPer100Km;
  const estimatedRangeKm =
    consumptionLPer100Km > 0
      ? Math.round((remainingLiters / consumptionLPer100Km) * 100)
      : null;
  const fuelPercentage = Math.max(
    0,
    Math.min(
      100,
      device.fuelPct ??
        Math.round((remainingLiters / tankCapacityLiters) * 100),
    ),
  );

  const handleLogFuel = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedbackBanner(null);

    const parsedLiters = Number(litersInput);
    if (
      eventMode !== 'full_tank' &&
      (!Number.isFinite(parsedLiters) || parsedLiters <= 0)
    ) {
      setFeedbackBanner({
        kind: 'error',
        text: 'Enter a valid positive fuel amount in liters.',
      });
      return;
    }

    const parsedTotalCost = Number(totalCostInput);
    try {
      const result = await logFuelMutation.mutateAsync({
        deviceId: device.id,
        payload: {
          mode: eventMode,
          ...(eventMode !== 'full_tank' ? { liters: parsedLiters } : {}),
          ...(Number.isFinite(parsedTotalCost) && parsedTotalCost > 0
            ? { totalCost: parsedTotalCost }
            : {}),
          ...(Math.abs(device.lat) > 0.001 || Math.abs(device.lng) > 0.001
            ? { lat: device.lat, lon: device.lng }
            : {}),
          ...(noteInput.trim() ? { note: noteInput.trim() } : {}),
        },
      });

      applyDeviceSettings(device.id, {
        fuelRemainingL: result.device.fuelRemainingL ?? null,
        fuelTankCapacityL:
          result.device.fuelTankCapacityL ?? tankCapacityLiters,
        fuelPct:
          result.device.fuelPct != null
            ? Math.round(result.device.fuelPct)
            : fuelPercentage,
        fuelPricePerLiter:
          result.device.fuelPricePerLiter ?? device.fuelPricePerLiter ?? 1.5,
        lowFuelAlertState: result.device.lowFuelAlertState ?? 'ok',
      });
      setTotalCostInput('');
      setNoteInput('');
      setFeedbackBanner({
        kind: 'success',
        text: `Tank updated to ${result.device.fuelRemainingL?.toFixed(1)}L (${result.device.fuelPct}%).`,
      });
    } catch (error) {
      setFeedbackBanner({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to log fuel',
      });
    }
  };

  const handleApplyVogePreset = async () => {
    const presetValues = {
      fuelProfile: 'voge_cu525' as const,
      fuelTankCapacityL: 15,
      fuelLPer100Km: 4.2,
      lowFuelThresholdPct: 20,
      riderCargoKg: 145,
    };

    setFuelProfile(presetValues.fuelProfile);
    setTankCapacityInput(String(presetValues.fuelTankCapacityL));
    setConsumptionInput(String(presetValues.fuelLPer100Km));
    setLowThresholdInput(String(presetValues.lowFuelThresholdPct));
    setRiderCargoKgInput(String(presetValues.riderCargoKg));
    setFeedbackBanner(null);

    try {
      const updatedDevice = await updateDeviceMutation.mutateAsync({
        id: device.id,
        payload: presetValues,
      });
      applyDeviceSettings(device.id, {
        fuelProfile: updatedDevice.fuelProfile ?? presetValues.fuelProfile,
        fuelTankCapacityL:
          updatedDevice.fuelTankCapacityL ?? presetValues.fuelTankCapacityL,
        fuelLPer100Km:
          updatedDevice.fuelLPer100Km ?? presetValues.fuelLPer100Km,
        lowFuelThresholdPct:
          updatedDevice.lowFuelThresholdPct ?? presetValues.lowFuelThresholdPct,
        riderCargoKg: updatedDevice.riderCargoKg ?? presetValues.riderCargoKg,
      });
      setFeedbackBanner({
        kind: 'success',
        text: 'Applied Voge CU525 specs (15.0L tank · 4.2 L/100km · 145kg rider+bags).',
      });
    } catch (error) {
      setFeedbackBanner({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to apply specs',
      });
    }
  };

  const handleSaveProfileConfig = async () => {
    setFeedbackBanner(null);
    const parsedTankCapacity = Number(tankCapacityInput);
    const parsedConsumption = Number(consumptionInput);
    const parsedThreshold = Number(lowThresholdInput);
    const parsedRiderCargo = Number(riderCargoKgInput);

    if (
      !Number.isFinite(parsedTankCapacity) ||
      parsedTankCapacity <= 0 ||
      !Number.isFinite(parsedConsumption) ||
      parsedConsumption <= 0
    ) {
      setFeedbackBanner({
        kind: 'error',
        text: 'Tank capacity and base consumption must be positive numbers.',
      });
      return;
    }

    try {
      const updatedDevice = await updateDeviceMutation.mutateAsync({
        id: device.id,
        payload: {
          fuelProfile,
          fuelTankCapacityL: parsedTankCapacity,
          fuelLPer100Km: parsedConsumption,
          ...(Number.isFinite(parsedThreshold)
            ? { lowFuelThresholdPct: Math.round(parsedThreshold) }
            : {}),
          ...(Number.isFinite(parsedRiderCargo)
            ? { riderCargoKg: Math.round(parsedRiderCargo) }
            : {}),
        },
      });
      applyDeviceSettings(device.id, {
        fuelProfile: updatedDevice.fuelProfile ?? fuelProfile,
        fuelTankCapacityL:
          updatedDevice.fuelTankCapacityL ?? parsedTankCapacity,
        fuelLPer100Km: updatedDevice.fuelLPer100Km ?? parsedConsumption,
        lowFuelThresholdPct:
          updatedDevice.lowFuelThresholdPct ?? Math.round(parsedThreshold),
        riderCargoKg:
          updatedDevice.riderCargoKg ?? Math.round(parsedRiderCargo),
        fuelPricePerLiter:
          updatedDevice.fuelPricePerLiter ?? device.fuelPricePerLiter ?? 1.5,
      });
      setFeedbackBanner({ kind: 'success', text: 'Fuel profile saved.' });
    } catch (error) {
      setFeedbackBanner({
        kind: 'error',
        text:
          error instanceof Error ? error.message : 'Failed to save fuel config',
      });
    }
  };

  return (
    <ModalShell
      title="Fuel & Voge CU525 Tank Manager"
      subtitle={device.name}
      icon={<Fuel className="h-4 w-4 text-cyan-400" />}
      onClose={onClose}
    >
      <div className="mt-3 max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        <div className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Estimated Tank Level
              </div>
              <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                {remainingLiters.toFixed(1)}L{' '}
                <span className="text-xs font-normal text-zinc-400">
                  / {tankCapacityLiters}L ({fuelPercentage}%)
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Est. Range
              </div>
              <div className="font-mono-tabular mt-0.5 flex items-center justify-end gap-1 text-base font-bold text-cyan-300">
                <Gauge className="h-3.5 w-3.5" />
                {estimatedRangeKm != null ? `~${estimatedRangeKm} km` : '—'}
              </div>
            </div>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all ${
                fuelPercentage <= 10
                  ? 'bg-rose-500'
                  : fuelPercentage <= (device.lowFuelThresholdPct ?? 20)
                    ? 'bg-amber-400'
                    : 'bg-cyan-400'
              }`}
              style={{ width: `${fuelPercentage}%` }}
            />
          </div>
          <div className="mt-2.5 flex justify-end">
            <Link
              href="/dashboard/fuel"
              onClick={onClose}
              className="text-[11px] font-semibold text-cyan-300 transition hover:text-cyan-200"
            >
              Open Full Fuel History &amp; Receipts →
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleLogFuel}
          className="space-y-3 rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5"
        >
          <div className="text-xs font-semibold text-white">
            Log Refill or Set Current Fuel
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'full_tank',
                  label: `Full Tank (${tankCapacityLiters}L)`,
                },
                { id: 'add_liters', label: 'Add Liters (+L)' },
                { id: 'set_level', label: 'Set Level (L)' },
              ] as const
            ).map((modeOption) => (
              <button
                key={modeOption.id}
                type="button"
                onClick={() => setEventMode(modeOption.id)}
                className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                  eventMode === modeOption.id
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                    : 'border-zinc-800 bg-[#141820] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {modeOption.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {eventMode !== 'full_tank' && (
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  {eventMode === 'add_liters'
                    ? 'Liters Added'
                    : 'Current Fuel (L)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={tankCapacityLiters}
                  required
                  value={litersInput}
                  onChange={(event) => setLitersInput(event.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Total Paid
                {Number(totalCostInput) > 0 &&
                Number(litersInput) > 0 &&
                eventMode === 'add_liters'
                  ? ` (${(Number(totalCostInput) / Number(litersInput)).toFixed(2)}/L)`
                  : ''}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 100.00"
                value={totalCostInput}
                onChange={(event) => setTotalCostInput(event.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div className={eventMode === 'full_tank' ? '' : 'col-span-2'}>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Note (optional)
              </label>
              <input
                type="text"
                placeholder="Shell 95, highway stop..."
                value={noteInput}
                onChange={(event) => setNoteInput(event.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={logFuelMutation.isPending}
            className="w-full cursor-pointer rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {logFuelMutation.isPending
              ? 'Updating Tank...'
              : 'Update Tank Level'}
          </button>
        </form>

        <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Vehicle Fuel Profile
            </span>
            <button
              type="button"
              disabled={updateDeviceMutation.isPending}
              onClick={() => void handleApplyVogePreset()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" />
              Apply Voge CU525 Specs
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-zinc-400">
                Tank (L)
              </label>
              <input
                type="number"
                step="0.5"
                value={tankCapacityInput}
                onChange={(event) => setTankCapacityInput(event.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-zinc-400">
                Base L/100km
              </label>
              <input
                type="number"
                step="0.1"
                value={consumptionInput}
                onChange={(event) => setConsumptionInput(event.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-zinc-400">
                Rider + Bags (kg)
              </label>
              <input
                type="number"
                min="0"
                max="1000"
                value={riderCargoKgInput}
                onChange={(event) => setRiderCargoKgInput(event.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-zinc-400">
                Low Alert (%)
              </label>
              <input
                type="number"
                min="5"
                max="50"
                value={lowThresholdInput}
                onChange={(event) => setLowThresholdInput(event.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={updateDeviceMutation.isPending}
            onClick={() => void handleSaveProfileConfig()}
            className="w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            Save Profile Settings
          </button>
        </div>

        {feedbackBanner && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              feedbackBanner.kind === 'error'
                ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {feedbackBanner.text}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
            <History className="h-3.5 w-3.5 text-zinc-400" />
            Recent Refills ({fuelLogs.length})
          </div>
          {fuelLogs.length === 0 ? (
            <div className="text-[11px] text-zinc-500">
              No refills logged yet.
            </div>
          ) : (
            fuelLogs.map((fuelLog) => (
              <div
                key={fuelLog.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-[#0d1015] px-3 py-2 text-[11px]"
              >
                <div>
                  <span className="font-semibold uppercase text-cyan-300">
                    {fuelLog.eventType.replace('_', ' ')}
                  </span>{' '}
                  <span className="font-mono-tabular text-white">
                    → {fuelLog.tankLevelAfterL.toFixed(1)}L
                  </span>
                  {fuelLog.litersAdded > 0 && (
                    <span className="text-emerald-300">
                      {' '}
                      (+{fuelLog.litersAdded.toFixed(1)}L)
                    </span>
                  )}
                  {fuelLog.note && (
                    <span className="ml-1.5 text-zinc-400">
                      · {fuelLog.note}
                    </span>
                  )}
                </div>
                <span className="font-mono-tabular text-[10px] text-zinc-500">
                  {new Date(fuelLog.recordedAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </ModalShell>
  );
}
