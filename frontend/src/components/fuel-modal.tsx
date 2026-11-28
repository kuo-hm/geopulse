'use client';

import { useCallback, useEffect, useState } from 'react';
import { Fuel, Gauge, History, Sparkles, X } from 'lucide-react';
import { api, type ApiFuelLog, type FuelProfileKey } from '@/lib/api';
import { useTelemetryStore, type VehicleTelemetry } from '@/store/use-telemetry-store';

interface FuelModalProps {
  device: VehicleTelemetry;
  onClose: () => void;
}

export function FuelModal({ device, onClose }: FuelModalProps) {
  const { applyDeviceSettings } = useTelemetryStore();
  const [mode, setMode] = useState<'full_tank' | 'add_liters' | 'set_level'>('add_liters');
  const [litersInput, setLitersInput] = useState('5');
  const [priceInput, setPriceInput] = useState(
    String(device.fuelPricePerLiter ?? 1.5),
  );
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState<FuelProfileKey>(device.fuelProfile ?? 'voge_cu525');
  const [tankCap, setTankCap] = useState(String(device.fuelTankCapacityL ?? 15));
  const [baseConsump, setBaseConsump] = useState(String(device.fuelLPer100Km ?? 4.2));
  const [lowThreshold, setLowThreshold] = useState(String(device.lowFuelThresholdPct ?? 20));
  const [riderCargoKg, setRiderCargoKg] = useState(String(device.riderCargoKg ?? 145));
  const [savingConfig, setSavingConfig] = useState(false);

  const [logs, setLogs] = useState<ApiFuelLog[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const loadLogs = useCallback(() => {
    api
      .listFuelLogs(device.id, 15)
      .then((res) => setLogs(res.items ?? []))
      .catch(() => setLogs([]));
  }, [device.id]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const capacity = device.fuelTankCapacityL ?? 15;
  const remainingL =
    device.fuelRemainingL ?? Number((((device.fuelPct ?? 0) / 100) * capacity).toFixed(1));
  const baseL100 = device.fuelLPer100Km ?? 4.2;
  const rangeKm = baseL100 > 0 ? Math.round((remainingL / baseL100) * 100) : null;
  const pct = Math.max(0, Math.min(100, device.fuelPct ?? Math.round((remainingL / capacity) * 100)));

  const handleLogFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const price = Number(priceInput);
      const res = await api.logFuel(device.id, {
        mode,
        ...(mode !== 'full_tank' ? { liters: Number(litersInput) } : {}),
        ...(Number.isFinite(price) && price > 0 ? { pricePerLiter: price } : {}),
        ...(noteInput.trim() ? { note: noteInput.trim() } : {}),
      });
      applyDeviceSettings(device.id, {
        fuelRemainingL: res.device.fuelRemainingL ?? null,
        fuelTankCapacityL: res.device.fuelTankCapacityL ?? capacity,
        fuelPct: res.device.fuelPct != null ? Math.round(res.device.fuelPct) : pct,
        fuelPricePerLiter: res.device.fuelPricePerLiter ?? price,
        lowFuelAlertState: res.device.lowFuelAlertState ?? 'ok',
      });
      setNoteInput('');
      setMessage(`Tank updated to ${res.device.fuelRemainingL?.toFixed(1)}L (${res.device.fuelPct}%).`);
      loadLogs();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to log fuel');
    } finally {
      setSaving(false);
    }
  };

  const applyVogePreset = async () => {
    setProfile('voge_cu525');
    setTankCap('15');
    setBaseConsump('4.2');
    setLowThreshold('20');
    setRiderCargoKg('145');
    setSavingConfig(true);
    setMessage(null);
    try {
      const updated = await api.updateDevice(device.id, {
        fuelProfile: 'voge_cu525',
        fuelTankCapacityL: 15,
        fuelLPer100Km: 4.2,
        lowFuelThresholdPct: 20,
        riderCargoKg: Number(riderCargoKg) || 145,
      });
      applyDeviceSettings(device.id, {
        fuelProfile: updated.fuelProfile ?? 'voge_cu525',
        fuelTankCapacityL: updated.fuelTankCapacityL ?? 15,
        fuelLPer100Km: updated.fuelLPer100Km ?? 4.2,
        lowFuelThresholdPct: updated.lowFuelThresholdPct ?? 20,
        riderCargoKg: updated.riderCargoKg ?? 145,
      });
      setMessage('Applied Voge CU525 specs (15.0L tank · 4.2 L/100km · 145kg rider+bags).');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to apply specs');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setMessage(null);
    try {
      const updated = await api.updateDevice(device.id, {
        fuelProfile: profile,
        fuelTankCapacityL: Number(tankCap),
        fuelLPer100Km: Number(baseConsump),
        lowFuelThresholdPct: Number(lowThreshold),
        riderCargoKg: Number(riderCargoKg),
        fuelPricePerLiter: Number(priceInput),
      });
      applyDeviceSettings(device.id, {
        fuelProfile: updated.fuelProfile ?? profile,
        fuelTankCapacityL: updated.fuelTankCapacityL ?? Number(tankCap),
        fuelLPer100Km: updated.fuelLPer100Km ?? Number(baseConsump),
        lowFuelThresholdPct: updated.lowFuelThresholdPct ?? Number(lowThreshold),
        riderCargoKg: updated.riderCargoKg ?? Number(riderCargoKg),
        fuelPricePerLiter: updated.fuelPricePerLiter ?? Number(priceInput),
      });
      setMessage('Fuel profile saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save fuel config');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#12151c] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Fuel className="h-4 w-4 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Fuel &amp; Voge CU525 Tank Manager</h3>
              <p className="text-[11px] text-zinc-400">{device.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          {/* Tank Status */}
          <div className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Estimated Tank Level
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                  {remainingL.toFixed(1)}L{' '}
                  <span className="text-xs font-normal text-zinc-400">/ {capacity}L ({pct}%)</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Est. Range
                </div>
                <div className="font-mono-tabular mt-0.5 flex items-center justify-end gap-1 text-base font-bold text-cyan-300">
                  <Gauge className="h-3.5 w-3.5" />
                  {rangeKm != null ? `~${rangeKm} km` : '—'}
                </div>
              </div>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className={`h-full transition-all ${
                  pct <= 10 ? 'bg-rose-500' : pct <= (device.lowFuelThresholdPct ?? 20) ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Log Refill / Set Level */}
          <form onSubmit={handleLogFuel} className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5 space-y-3">
            <div className="text-xs font-semibold text-white">Log Refill or Set Current Fuel</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'full_tank', label: `Full Tank (${capacity}L)` },
                  { id: 'add_liters', label: 'Add Liters (+L)' },
                  { id: 'set_level', label: 'Set Level (L)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                    mode === m.id
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                      : 'border-zinc-800 bg-[#141820] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {mode !== 'full_tank' && (
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    {mode === 'add_liters' ? 'Liters Added' : 'Current Fuel (L)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max={capacity}
                    required
                    value={litersInput}
                    onChange={(e) => setLitersInput(e.target.value)}
                    className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Price / Liter</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div className={mode === 'full_tank' ? '' : 'col-span-2'}>
                <label className="mb-1 block text-[11px] text-zinc-400">Note (optional)</label>
                <input
                  type="text"
                  placeholder="Shell 95, highway stop..."
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full cursor-pointer rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {saving ? 'Updating Tank...' : 'Update Tank Level'}
            </button>
          </form>

          {/* Voge CU525 Specs & Alert Config */}
          <div className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">Vehicle Fuel Profile</span>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void applyVogePreset()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <Sparkles className="h-3 w-3" />
                Apply Voge CU525 Specs
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] text-zinc-400">Tank (L)</label>
                <input
                  type="number"
                  step="0.5"
                  value={tankCap}
                  onChange={(e) => setTankCap(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-400">Base L/100km</label>
                <input
                  type="number"
                  step="0.1"
                  value={baseConsump}
                  onChange={(e) => setBaseConsump(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-400">Rider + Bags (kg)</label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  value={riderCargoKg}
                  onChange={(e) => setRiderCargoKg(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-400">Low Alert (%)</label>
                <input
                  type="number"
                  min="5"
                  max="50"
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveConfig()}
              className="w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              Save Profile Settings
            </button>
          </div>

          {message && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {message}
            </div>
          )}

          {/* Refill Logs */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <History className="h-3.5 w-3.5 text-zinc-400" />
              Recent Refills ({logs.length})
            </div>
            {logs.length === 0 ? (
              <div className="text-[11px] text-zinc-500">No refills logged yet.</div>
            ) : (
              logs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-[#0d1015] px-3 py-2 text-[11px]"
                >
                  <div>
                    <span className="font-semibold uppercase text-cyan-300">
                      {l.eventType.replace('_', ' ')}
                    </span>{' '}
                    <span className="font-mono-tabular text-white">
                      → {l.tankLevelAfterL.toFixed(1)}L
                    </span>
                    {l.litersAdded > 0 && (
                      <span className="text-emerald-300"> (+{l.litersAdded.toFixed(1)}L)</span>
                    )}
                    {l.note && <span className="ml-1.5 text-zinc-400">· {l.note}</span>}
                  </div>
                  <span className="font-mono-tabular text-[10px] text-zinc-500">
                    {new Date(l.recordedAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
