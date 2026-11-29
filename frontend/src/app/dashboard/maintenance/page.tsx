'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  History,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { PulseWaveLogo } from '@/components/brand-logo';
import { VOGE_CU525_SPEC_GROUPS } from '@/components/voge-cu525-specs';
import {
  api,
  type ApiMaintenanceItem,
  type ApiMaintenanceLog,
  type ApiMaintenanceSummary,
} from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';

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

export default function MaintenancePage() {
  const { devices, activeDeviceId, setActiveDeviceId, setDevices } = useTelemetryStore();

  useEffect(() => {
    if (devices.length > 0) return;
    api
      .listDevices()
      .then((list) => {
        if (!Array.isArray(list) || list.length === 0) return;
        setDevices(
          list.map((d) => ({
            id: d.id,
            imei: d.imei,
            name: d.name,
            plateNumber: d.plateNumber,
            vehicleType: d.vehicleType,
            model: 'Baanool GPS-311',
            online: d.status === 'online',
            motionState: d.motionState,
            lat: d.lastLat ?? 33.88355,
            lng: d.lastLon ?? -6.96633,
            speedKmh: Math.round(d.lastSpeedKmh ?? 0),
            heading: d.lastCourse ?? 0,
            batteryPct: d.batteryPct ?? 100,
            externalVoltageV: d.externalVoltageV ?? null,
            externalPowerConnected: d.externalPowerConnected ?? null,
            fuelPct: d.fuelPct ?? 0,
            fuelRemainingL: d.fuelRemainingL ?? null,
            fuelTankCapacityL: d.fuelTankCapacityL ?? 15,
            fuelLPer100Km: d.fuelLPer100Km ?? 4.2,
            fuelPricePerLiter: d.fuelPricePerLiter ?? 1.45,
            fuelProfile: d.fuelProfile ?? 'voge_cu525',
            riderCargoKg: d.riderCargoKg ?? 145,
            lowFuelThresholdPct: d.lowFuelThresholdPct ?? 20,
            lowFuelAlertState: d.lowFuelAlertState ?? 'ok',
            activePreset: d.activePreset ?? 'balanced',
            odometerKm: d.odometerKm ?? 0,
            accOn: Boolean(d.accOn),
            immobilized: Boolean(d.immobilized),
            oilCut: Boolean(d.immobilized),
            armed: Boolean(d.armed),
            overspeedKmh: d.overspeedKmh ?? 120,
            lastSeenAt: d.lastSeenAt,
            trail: [],
          })),
        );
        if (!activeDeviceId) {
          setActiveDeviceId(list[0].id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load devices');
      });
  }, [devices.length, activeDeviceId, setActiveDeviceId, setDevices]);

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [tab, setTab] = useState<'schedule' | 'history' | 'specs'>('schedule');
  const [summary, setSummary] = useState<ApiMaintenanceSummary | null>(null);
  const [logs, setLogs] = useState<ApiMaintenanceLog[]>([]);
  const [loading, setLoading] = useState(false);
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

  const refresh = async (deviceId: number) => {
    setLoading(true);
    setError(null);
    try {
      const [s, l] = await Promise.all([
        api.getMaintenance(deviceId),
        api.getMaintenanceLogs(deviceId, 50),
      ]);
      setSummary(s);
      setLogs(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load maintenance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeDevice) {
      void refresh(activeDevice.id);
    }
  }, [activeDevice?.id]);

  const handleSeedPreset = async (profile: 'voge_cu525_belt' | 'voge_cu525_chain') => {
    if (!activeDevice) return;
    setBusy(true);
    setError(null);
    try {
      const s = await api.seedMaintenancePreset(activeDevice.id, profile);
      setSummary(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply preset');
    } finally {
      setBusy(false);
    }
  };

  const openLogForm = (item: ApiMaintenanceItem) => {
    setLoggingItem(item);
    setLogKm(String(Math.round((summary?.odometerKm ?? activeDevice?.odometerKm ?? 0) * 10) / 10));
    setLogDate(new Date().toISOString().slice(0, 10));
    setLogCost('');
    setLogNotes('');
  };

  const handleSubmitLog = async () => {
    if (!activeDevice || !loggingItem) return;
    const km = Number(logKm);
    if (!Number.isFinite(km) || km < 0) {
      setError('Enter a valid odometer km value');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const isoDate = new Date(`${logDate}T12:00:00Z`).toISOString();
      await api.logMaintenanceService(activeDevice.id, loggingItem.id, {
        serviceKm: km,
        serviceAt: isoDate,
        ...(logCost.trim() ? { cost: Number(logCost) } : {}),
        ...(logNotes.trim() ? { notes: logNotes.trim() } : {}),
      });
      setLoggingItem(null);
      await refresh(activeDevice.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log service');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async () => {
    if (!activeDevice || !newName.trim()) {
      setError('Enter an item name');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createMaintenanceItem(activeDevice.id, {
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
      await refresh(activeDevice.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!activeDevice) return;
    setBusy(true);
    try {
      await api.deleteMaintenanceItem(activeDevice.id, itemId);
      await refresh(activeDevice.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    } finally {
      setBusy(false);
    }
  };

  const currentOdo = summary?.odometerKm ?? activeDevice?.odometerKm ?? 0;

  return (
    <div className="min-h-screen bg-[#080a0f] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#0d1117]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Cockpit
            </Link>
            <PulseWaveLogo className="h-6 w-6" />
            <span className="text-sm font-bold tracking-wide">Maintenance &amp; CU525 Specs</span>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/dashboard" className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-100">
              Live Map
            </Link>
            <Link href="/dashboard/playback" className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-100">
              Playback
            </Link>
            <Link href="/dashboard/geofences" className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-100">
              Geofences
            </Link>
            <Link href="/dashboard/reports" className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-100">
              Reports
            </Link>
            <Link
              href="/dashboard/maintenance"
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300"
            >
              Maintenance
            </Link>
          </nav>

          {devices.length > 0 && (
            <select
              value={activeDevice?.id ?? ''}
              onChange={(e) => setActiveDeviceId(Number(e.target.value))}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({Math.round(d.odometerKm ?? 0).toLocaleString()} km)
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Live Odometer</div>
            <div className="mt-1 font-mono-tabular text-2xl font-bold text-cyan-300">
              {currentOdo.toFixed(1)} <span className="text-xs font-normal text-zinc-400">km</span>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Overdue</div>
            <div className="mt-1 font-mono-tabular text-2xl font-bold text-rose-400">
              {summary?.overdueCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Due Soon</div>
            <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-300">
              {summary?.dueSoonCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Healthy / OK</div>
            <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-400">
              {summary?.okCount ?? 0}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#0d1117] px-4 py-3">
          <div className="flex items-center gap-2">
            {(
              [
                ['schedule', 'Schedule', Wrench],
                ['history', 'Service History', History],
                ['specs', 'Voge CU525 Specs', BookOpen],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === key
                    ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-300'
                    : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {tab === 'schedule' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !activeDevice}
                onClick={() => handleSeedPreset('voge_cu525_belt')}
                className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                Load Voge CU525 (Belt)
              </button>
              <button
                type="button"
                disabled={busy || !activeDevice}
                onClick={() => handleSeedPreset('voge_cu525_chain')}
                className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
              >
                Chain Variant
              </button>
              <button
                type="button"
                disabled={!activeDevice}
                onClick={() => setAddOpen((v) => !v)}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Custom Item
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {tab === 'schedule' && (
          <div className="space-y-3">
            {addOpen && (
              <div className="rounded-xl border border-emerald-500/30 bg-[#0d1117] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Item name (e.g. Fork Oil)"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ApiMaintenanceItem['category'])}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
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
                    value={newIntervalKm}
                    onChange={(e) => setNewIntervalKm(e.target.value)}
                    placeholder="Every km"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={newIntervalMonths}
                    onChange={(e) => setNewIntervalMonths(e.target.value)}
                    placeholder="Every months"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={newLastKm}
                    onChange={(e) => setNewLastKm(e.target.value)}
                    placeholder="Last done km"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs text-zinc-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAddCustom}
                    className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Save Item
                  </button>
                </div>
              </div>
            )}

            {loggingItem && (
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-4 space-y-3">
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
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[11px] text-zinc-400">Odometer (km)</label>
                    <input
                      type="number"
                      value={logKm}
                      onChange={(e) => setLogKm(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Date Done</label>
                    <input
                      type="date"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Cost (optional)</label>
                    <input
                      type="number"
                      value={logCost}
                      onChange={(e) => setLogCost(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={logNotes}
                    onChange={(e) => setLogNotes(e.target.value)}
                    placeholder="Notes (e.g. Motul 7100 10W-40 + OEM filter)"
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSubmitLog}
                    className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <p className="py-12 text-center text-xs text-zinc-500">Loading maintenance schedule...</p>
            ) : !summary || summary.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-700 bg-[#0d1117] p-8 text-center text-xs text-zinc-400">
                No maintenance items yet. Click <span className="font-semibold text-cyan-300">Load Voge CU525 (Belt)</span> above to populate the official schedule.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {summary.items
                  .filter((i) => i.enabled)
                  .map((item) => (
                    <div key={item.id} className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-zinc-100">{item.name}</span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[item.status]}`}
                            >
                              {item.status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-zinc-400">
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
                            className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-cyan-500/40 hover:text-cyan-300"
                          >
                            {item.status === 'unconfigured' ? 'Set Last' : 'Log Done'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="cursor-pointer rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.status !== 'unconfigured' && (
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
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
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full ${BAR_COLOR[item.status]}`}
                              style={{ width: `${Math.max(4, Math.min(100, item.progressPct))}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {item.notes && <p className="mt-2 text-[11px] text-zinc-500">{item.notes}</p>}
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-2">
            {logs.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-[#0d1117] py-12 text-center text-xs text-zinc-500">
                No service history logged yet.
              </div>
            ) : (
              logs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#0d1117] px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-zinc-100">{l.itemName}</div>
                    <div className="text-xs text-zinc-400">
                      {new Date(l.serviceAt).toLocaleDateString()} ·{' '}
                      <span className="font-mono-tabular text-cyan-300">
                        {l.serviceKm.toLocaleString()} km
                      </span>
                      {l.notes ? ` · ${l.notes}` : ''}
                    </div>
                  </div>
                  {l.cost != null && (
                    <span className="font-mono-tabular text-sm font-semibold text-emerald-300">
                      {l.cost.toFixed(2)}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'specs' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VOGE_CU525_SPEC_GROUPS.map((group) => (
              <div key={group.title} className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  {group.title}
                </h3>
                <div className="divide-y divide-zinc-800/80">
                  {group.rows.map((r) => (
                    <div key={r.label} className="flex items-center justify-between gap-4 py-2 text-xs">
                      <span className="text-zinc-400">{r.label}</span>
                      <span className="text-right font-mono-tabular text-zinc-100">{r.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
