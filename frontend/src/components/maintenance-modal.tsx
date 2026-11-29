'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Check, History, Plus, Trash2, Wrench, X } from 'lucide-react';
import {
  api,
  type ApiMaintenanceItem,
  type ApiMaintenanceLog,
  type ApiMaintenanceSummary,
} from '@/lib/api';
import type { VehicleTelemetry } from '@/store/use-telemetry-store';
import { VOGE_CU525_SPEC_GROUPS } from './voge-cu525-specs';

interface MaintenanceModalProps {
  device: VehicleTelemetry;
  onClose: () => void;
  onUpdated?: (summary: ApiMaintenanceSummary) => void;
}

const STATUS_BADGE: Record<ApiMaintenanceItem['status'], string> = {
  overdue: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  due_soon: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unconfigured: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40',
};

const BAR_COLOR: Record<ApiMaintenanceItem['status'], string> = {
  overdue: 'bg-rose-500',
  due_soon: 'bg-amber-400',
  ok: 'bg-emerald-400',
  unconfigured: 'bg-zinc-600',
};

export function MaintenanceModal({ device, onClose, onUpdated }: MaintenanceModalProps) {
  const [tab, setTab] = useState<'schedule' | 'history' | 'specs'>('schedule');
  const [summary, setSummary] = useState<ApiMaintenanceSummary | null>(null);
  const [logs, setLogs] = useState<ApiMaintenanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loggingItem, setLoggingItem] = useState<ApiMaintenanceItem | null>(null);
  const [logKm, setLogKm] = useState('');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logCost, setLogCost] = useState('');
  const [logNotes, setLogNotes] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ApiMaintenanceItem['category']>('other');
  const [newIntervalKm, setNewIntervalKm] = useState('6000');
  const [newIntervalMonths, setNewIntervalMonths] = useState('12');
  const [newLastKm, setNewLastKm] = useState('');

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, l] = await Promise.all([
        api.getMaintenance(device.id),
        api.getMaintenanceLogs(device.id, 30),
      ]);
      setSummary(s);
      setLogs(l);
      onUpdated?.(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load maintenance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [device.id]);

  const handleSeedPreset = async (profile: 'voge_cu525_belt' | 'voge_cu525_chain') => {
    setBusy(true);
    setError(null);
    try {
      const s = await api.seedMaintenancePreset(device.id, profile);
      setSummary(s);
      onUpdated?.(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply preset');
    } finally {
      setBusy(false);
    }
  };

  const openLogForm = (item: ApiMaintenanceItem) => {
    setLoggingItem(item);
    setLogKm(String(Math.round((summary?.odometerKm ?? device.odometerKm ?? 0) * 10) / 10));
    setLogDate(new Date().toISOString().slice(0, 10));
    setLogCost('');
    setLogNotes('');
  };

  const handleSubmitLog = async () => {
    if (!loggingItem) return;
    const km = Number(logKm);
    if (!Number.isFinite(km) || km < 0) {
      setError('Enter a valid odometer km value');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const isoDate = new Date(`${logDate}T12:00:00Z`).toISOString();
      await api.logMaintenanceService(device.id, loggingItem.id, {
        serviceKm: km,
        serviceAt: isoDate,
        ...(logCost.trim() ? { cost: Number(logCost) } : {}),
        ...(logNotes.trim() ? { notes: logNotes.trim() } : {}),
      });
      setLoggingItem(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log service');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async () => {
    if (!newName.trim()) {
      setError('Enter an item name');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createMaintenanceItem(device.id, {
        name: newName.trim(),
        category: newCategory,
        intervalKm: newIntervalKm.trim() ? Number(newIntervalKm) : null,
        intervalMonths: newIntervalMonths.trim() ? Number(newIntervalMonths) : null,
        lastServiceKm: newLastKm.trim() ? Number(newLastKm) : null,
        lastServiceAt: newLastKm.trim() ? new Date().toISOString() : null,
      });
      setNewName('');
      setNewLastKm('');
      setAddOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    setBusy(true);
    try {
      await api.deleteMaintenanceItem(device.id, itemId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    } finally {
      setBusy(false);
    }
  };

  const currentOdo = summary?.odometerKm ?? device.odometerKm ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-800 bg-[#0d1016] text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Wrench className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold tracking-wide text-zinc-100">
                Bike Maintenance · {device.name}
              </h2>
              <p className="text-[11px] text-zinc-400">
                Live ODO: <span className="font-mono-tabular text-cyan-300">{currentOdo.toFixed(1)} km</span>
                {summary ? ` · ${summary.overdueCount} overdue · ${summary.dueSoonCount} due soon` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-2.5">
          {(
            [
              ['schedule', 'Schedule', Wrench],
              ['history', 'History', History],
              ['specs', 'CU525 Specs', BookOpen],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === key
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-zinc-400 hover:bg-zinc-800/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {tab === 'schedule' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-xs text-zinc-300">
                  Load factory schedule (<span className="text-cyan-300">Manual Q/LX 1041-2023</span>)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSeedPreset('voge_cu525_belt')}
                    className="cursor-pointer rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50"
                  >
                    Voge CU525 (Belt)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSeedPreset('voge_cu525_chain')}
                    className="cursor-pointer rounded-lg bg-zinc-800 border border-zinc-700 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
                  >
                    Chain Variant
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddOpen((v) => !v)}
                    className="flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                  >
                    <Plus className="h-3 w-3" />
                    Custom
                  </button>
                </div>
              </div>

              {addOpen && (
                <div className="rounded-xl border border-emerald-500/30 bg-zinc-900/70 p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Item name (e.g. Fork Oil)"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as ApiMaintenanceItem['category'])}
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    >
                      <option value="engine">Engine</option>
                      <option value="drivetrain">Drivetrain</option>
                      <option value="brakes">Brakes</option>
                      <option value="fluids">Fluids</option>
                      <option value="chassis">Chassis</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={newIntervalKm}
                      onChange={(e) => setNewIntervalKm(e.target.value)}
                      placeholder="Every km"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      value={newIntervalMonths}
                      onChange={(e) => setNewIntervalMonths(e.target.value)}
                      placeholder="Every months"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      value={newLastKm}
                      onChange={(e) => setNewLastKm(e.target.value)}
                      placeholder="Last done km"
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddOpen(false)}
                      className="cursor-pointer rounded-lg px-2.5 py-1 text-xs text-zinc-400"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAddCustom}
                      className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Save Item
                    </button>
                  </div>
                </div>
              )}

              {loggingItem && (
                <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-cyan-200">
                      Log / Set Last Service: {loggingItem.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLoggingItem(null)}
                      className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-200"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-400">Odometer (km)</label>
                      <input
                        type="number"
                        value={logKm}
                        onChange={(e) => setLogKm(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400">Date Done</label>
                      <input
                        type="date"
                        value={logDate}
                        onChange={(e) => setLogDate(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400">Cost (optional)</label>
                      <input
                        type="number"
                        value={logCost}
                        onChange={(e) => setLogCost(e.target.value)}
                        placeholder="0.00"
                        className="mt-0.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={logNotes}
                      onChange={(e) => setLogNotes(e.target.value)}
                      placeholder="Notes (e.g. Motul 7100 10W-40 + OEM filter)"
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSubmitLog}
                      className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <p className="py-6 text-center text-xs text-zinc-500">Loading schedule...</p>
              ) : !summary || summary.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-700 p-6 text-center text-xs text-zinc-400">
                  No maintenance items yet. Click <span className="text-cyan-300 font-semibold">Voge CU525 (Belt)</span> above to load the official schedule.
                </div>
              ) : (
                <div className="space-y-2">
                  {summary.items
                    .filter((i) => i.enabled)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-zinc-100">{item.name}</span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[item.status]}`}
                              >
                                {item.status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-400">
                              {item.intervalKm ? `Every ${item.intervalKm.toLocaleString()} km` : ''}
                              {item.intervalKm && item.intervalMonths ? ' · ' : ''}
                              {item.intervalMonths ? `Every ${item.intervalMonths} mo` : ''}
                              {item.lastServiceKm != null
                                ? ` · Last: ${item.lastServiceKm.toLocaleString()} km`
                                : ''}
                              {item.lastServiceAt
                                ? ` (${new Date(item.lastServiceAt).toLocaleDateString()})`
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openLogForm(item)}
                              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-cyan-500/40 hover:text-cyan-300"
                            >
                              {item.status === 'unconfigured' ? 'Set Last' : 'Log Done'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              className="cursor-pointer rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {item.status !== 'unconfigured' && (
                          <div className="mt-2">
                            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-zinc-400">
                              <span>
                                {item.remainingKm != null
                                  ? item.remainingKm <= 0
                                    ? `${Math.abs(Math.round(item.remainingKm))} km overdue`
                                    : `${Math.round(item.remainingKm).toLocaleString()} km left (due ${item.nextDueKm?.toLocaleString()} km)`
                                  : 'Time-based'}
                              </span>
                              <span>
                                {item.remainingDays != null
                                  ? item.remainingDays <= 0
                                    ? `${Math.abs(item.remainingDays)}d overdue`
                                    : `${item.remainingDays}d left`
                                  : ''}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                              <div
                                className={`h-full ${BAR_COLOR[item.status]}`}
                                style={{ width: `${Math.max(4, Math.min(100, item.progressPct))}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {item.notes && (
                          <p className="mt-1.5 text-[10px] text-zinc-500">{item.notes}</p>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-2">
              {logs.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">
                  No service history logged yet.
                </p>
              ) : (
                logs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/40 px-3 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">{l.itemName}</div>
                      <div className="text-[11px] text-zinc-400">
                        {new Date(l.serviceAt).toLocaleDateString()} ·{' '}
                        <span className="font-mono-tabular text-cyan-300">
                          {l.serviceKm.toLocaleString()} km
                        </span>
                        {l.notes ? ` · ${l.notes}` : ''}
                      </div>
                    </div>
                    {l.cost != null && (
                      <span className="font-mono-tabular text-xs font-semibold text-emerald-300">
                        {l.cost.toFixed(2)}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'specs' && (
            <div className="space-y-3">
              {VOGE_CU525_SPEC_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3"
                >
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {group.title}
                  </h3>
                  <div className="divide-y divide-zinc-800/80">
                    {group.rows.map((r) => (
                      <div
                        key={r.label}
                        className="flex items-center justify-between gap-4 py-1.5 text-xs"
                      >
                        <span className="text-zinc-400">{r.label}</span>
                        <span className="text-right font-mono-tabular text-zinc-100">
                          {r.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
