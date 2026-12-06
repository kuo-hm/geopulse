'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Droplets,
  Fuel,
  Gauge,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import type { ApiFuelLog, FuelEventType } from '@/lib/api';
import {
  useDeleteFuelLogMutation,
  useFuelLogsQuery,
  useLogFuelMutation,
} from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format';
import { useTelemetryStore } from '@/store/use-telemetry-store';

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function FuelTrackingView() {
  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const setActiveDeviceId = useTelemetryStore(
    (state) => state.setActiveDeviceId,
  );

  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const { data: logsResponse, isLoading } = useFuelLogsQuery(
    activeDevice?.id,
    100,
  );
  const logFuelMutation = useLogFuelMutation();
  const deleteFuelMutation = useDeleteFuelLogMutation();

  const logs = logsResponse?.items ?? [];
  const summary = logsResponse?.summary;

  const [mode, setMode] = useState<FuelEventType>('add_liters');
  const [litersInput, setLitersInput] = useState('5');
  const [percentInput, setPercentInput] = useState('50');
  const [totalCostInput, setTotalCostInput] = useState('');
  const [recordedAtInput, setRecordedAtInput] = useState(() =>
    toLocalDateTimeInput(new Date()),
  );
  const [locCoords, setLocCoords] = useState<{
    lat: number;
    lon: number;
    source: 'browser' | 'bike';
  } | null>(null);
  const [locationName, setLocationName] = useState('');
  const [locLoading, setLocLoading] = useState(false);
  const locationEditedRef = useRef(false);
  const [noteInput, setNoteInput] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [previewLog, setPreviewLog] = useState<ApiFuelLog | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const tankCapacity = activeDevice?.fuelTankCapacityL ?? 15;
  const currentL = activeDevice?.fuelRemainingL ?? 0;
  const currentPct = activeDevice?.fuelPct ?? 0;
  const consumption = activeDevice?.fuelLPer100Km ?? 4.2;
  const estRangeKm =
    consumption > 0 ? Math.round((currentL / consumption) * 100) : 0;

  const reverseGeocode = useCallback(async (lat: number, lon: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        address?: {
          road?: string;
          suburb?: string;
          town?: string;
          city?: string;
          state?: string;
        };
        display_name?: string;
      };
      const a = data.address;
      const parts = [a?.road, a?.suburb || a?.town || a?.city || a?.state]
        .filter((p): p is string => Boolean(p && p.trim()))
        .filter((p, i, arr) => arr.indexOf(p) === i);
      const label =
        parts.length > 0
          ? parts.join(', ')
          : data.display_name?.split(',').slice(0, 2).join(', ');
      if (label && !locationEditedRef.current) {
        setLocationName(label);
      }
    } catch {
      // Optional reverse geocoding
    }
  }, []);

  const useBikeGps = useCallback(() => {
    if (
      !activeDevice ||
      (Math.abs(activeDevice.lat) <= 0.001 &&
        Math.abs(activeDevice.lng) <= 0.001)
    ) {
      return;
    }
    setLocCoords({
      lat: activeDevice.lat,
      lon: activeDevice.lng,
      source: 'bike',
    });
    void reverseGeocode(activeDevice.lat, activeDevice.lng);
  }, [activeDevice, reverseGeocode]);

  const useBrowserGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (Math.abs(latitude) > 0.001 || Math.abs(longitude) > 0.001) {
          locationEditedRef.current = false;
          setLocCoords({ lat: latitude, lon: longitude, source: 'browser' });
          void reverseGeocode(latitude, longitude);
        }
        setLocLoading(false);
      },
      () => {
        setLocLoading(false);
        useBikeGps();
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [reverseGeocode, useBikeGps]);

  useEffect(() => {
    locationEditedRef.current = false;
    useBikeGps();
  }, [activeDevice?.id, useBikeGps]);

  const parsedTotal = Number(totalCostInput);
  const parsedLitersVal = Number(litersInput);
  const parsedLiters =
    mode === 'add_liters'
      ? parsedLitersVal
      : mode === 'full_tank'
        ? Number.isFinite(parsedLitersVal) && parsedLitersVal > 0
          ? parsedLitersVal
          : Math.max(0, tankCapacity - currentL)
        : 0;
  const calcPricePerLiter =
    Number.isFinite(parsedTotal) &&
    parsedTotal > 0 &&
    Number.isFinite(parsedLiters) &&
    parsedLiters > 0
      ? parsedTotal / parsedLiters
      : null;

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setReceiptImage(compressed);
      setStatusMsg(null);
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to process image',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeDevice) return;
    setStatusMsg(null);

    try {
      const parsedDate = recordedAtInput ? new Date(recordedAtInput) : null;
      await logFuelMutation.mutateAsync({
        deviceId: activeDevice.id,
        payload: {
          mode,
          ...(mode === 'add_liters' ||
          (mode === 'full_tank' &&
            Number.isFinite(parsedLitersVal) &&
            parsedLitersVal > 0)
            ? { liters: parsedLitersVal }
            : {}),
          ...(mode === 'set_level' ? { percent: Number(percentInput) } : {}),
          ...(Number.isFinite(parsedTotal) && parsedTotal > 0
            ? { totalCost: parsedTotal }
            : {}),
          ...(locCoords ? { lat: locCoords.lat, lon: locCoords.lon } : {}),
          ...(locationName.trim()
            ? { locationName: locationName.trim() }
            : {}),
          ...(noteInput.trim() ? { note: noteInput.trim() } : {}),
          ...(receiptImage ? { receiptImage } : {}),
          ...(parsedDate && !Number.isNaN(parsedDate.getTime())
            ? { recordedAt: parsedDate.toISOString() }
            : {}),
        },
      });
      setTotalCostInput('');
      setNoteInput('');
      setReceiptImage(null);
      setRecordedAtInput(toLocalDateTimeInput(new Date()));
      setStatusMsg({ tone: 'ok', text: 'Fuel refill logged successfully.' });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to log fuel',
      });
    }
  };

  const handleDelete = async (logId: number) => {
    if (!activeDevice) return;
    try {
      await deleteFuelMutation.mutateAsync({
        deviceId: activeDevice.id,
        logId,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete log',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#090b0f] px-4 pb-16 pt-24 text-zinc-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1360px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800/80 bg-[#10141a] p-5">
          <div>
            <h1 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <Fuel className="h-5 w-5 text-cyan-400" />
              Fuel Tracking &amp; Fillings History
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Log every refill, fuel price, odometer snapshot, and receipt photo.
            </p>
          </div>

          {devices.length > 0 && (
            <select
              aria-label="Select vehicle"
              value={activeDevice?.id ?? ''}
              onChange={(e) => setActiveDeviceId(Number(e.target.value))}
              className="rounded-xl border border-zinc-700/80 bg-[#151922] px-3.5 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-500"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.imei})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800/80 bg-[#10141a] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Current Tank</span>
              <Gauge className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
              {currentL.toFixed(1)}L{' '}
              <span className="text-sm font-normal text-zinc-400">
                / {tankCapacity.toFixed(0)}L ({Math.round(currentPct)}%)
              </span>
            </div>
            <div className="mt-1 text-xs text-cyan-300">
              ~{estRangeKm} km estimated range
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#10141a] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Total Fuel Added</span>
              <Droplets className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-emerald-300">
              {(summary?.totalLitersAdded ?? 0).toFixed(1)} L
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Across {summary?.refillCount ?? 0} refills
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#10141a] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Total Spent</span>
              <Receipt className="h-4 w-4 text-amber-400" />
            </div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-amber-300">
              {(summary?.totalCost ?? 0).toFixed(2)}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Logged refill spend
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#10141a] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Avg Price / Liter</span>
              <Fuel className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
              {summary?.avgPricePerLiter != null
                ? summary.avgPricePerLiter.toFixed(2)
                : '--'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Last:{' '}
              {summary?.lastRefillAt
                ? formatDateTime(summary.lastRefillAt)
                : 'No refills yet'}
            </div>
          </div>
        </div>

        {/* Main Grid: Form + History */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Log Refill Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4 rounded-2xl border border-zinc-800/80 bg-[#10141a] p-5 lg:col-span-4"
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
              Log Refill / Calibration
            </h2>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-800 bg-[#090b0f] p-1">
              {(
                [
                  { key: 'add_liters', label: 'Add Liters' },
                  { key: 'full_tank', label: 'Full Tank' },
                  { key: 'set_level', label: 'Set %' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setMode(item.key);
                    if (item.key === 'full_tank') {
                      const est = Math.max(
                        0.5,
                        Number((tankCapacity - currentL).toFixed(1)),
                      );
                      setLitersInput(String(est));
                    }
                  }}
                  className={`cursor-pointer rounded-lg px-2 py-2 text-xs font-semibold transition ${
                    mode === item.key
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {(mode === 'add_liters' || mode === 'full_tank') && (
              <label className="block">
                <span className="mb-1 block text-xs text-zinc-400">
                  {mode === 'full_tank'
                    ? 'Liters Filled (optional)'
                    : 'Liters Added'}
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required={mode === 'add_liters'}
                  value={litersInput}
                  onChange={(e) => setLitersInput(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </label>
            )}

            {mode === 'set_level' && (
              <label className="block">
                <span className="mb-1 block text-xs text-zinc-400">
                  Tank Level (%)
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={percentInput}
                  onChange={(e) => setPercentInput(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs text-zinc-400">
                  Total Paid
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 100.00"
                  value={totalCostInput}
                  onChange={(e) => setTotalCostInput(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </label>
              <div className="rounded-xl border border-zinc-800/80 bg-[#090b0f] px-3 py-2">
                <span className="block text-[10px] uppercase text-zinc-500">
                  Calc. Price / L
                </span>
                <span className="font-mono-tabular mt-0.5 block text-sm font-bold text-amber-300">
                  {calcPricePerLiter != null
                    ? `${calcPricePerLiter.toFixed(2)} / L`
                    : '--'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">
                  Refuel Location{' '}
                  {locCoords
                    ? `(${locCoords.source === 'browser' ? 'My GPS' : 'Bike GPS'})`
                    : ''}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={useBrowserGps}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                  >
                    <LocateFixed className="h-3 w-3" />
                    {locLoading ? 'Locating...' : 'Use My GPS'}
                  </button>
                  <button
                    type="button"
                    onClick={useBikeGps}
                    className="cursor-pointer rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300 hover:border-zinc-500"
                  >
                    Bike GPS
                  </button>
                </div>
              </div>
              <input
                type="text"
                maxLength={200}
                placeholder="Auto-detected station / area"
                value={locationName}
                onChange={(e) => {
                  locationEditedRef.current = true;
                  setLocationName(e.target.value);
                }}
                className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              />
              {locCoords && (
                <div className="font-mono-tabular text-[10px] text-zinc-500">
                  {locCoords.lat.toFixed(5)}, {locCoords.lon.toFixed(5)}
                </div>
              )}
            </div>

            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Date &amp; Time
              </span>
              <input
                type="datetime-local"
                value={recordedAtInput}
                onChange={(e) => setRecordedAtInput(e.target.value)}
                style={{ colorScheme: 'dark' }}
                className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Station / Note (optional)
              </span>
              <input
                type="text"
                maxLength={200}
                placeholder="e.g. Shell Ain Atiq"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-[#090b0f] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              />
            </label>

            <div>
              <span className="mb-1.5 block text-xs text-zinc-400">
                Receipt / Pump Photo (optional)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileSelected(e)}
                className="hidden"
              />
              {receiptImage ? (
                <div className="relative overflow-hidden rounded-xl border border-zinc-700">
                  <img
                    src={receiptImage}
                    alt="Receipt preview"
                    className="h-36 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setReceiptImage(null)}
                    className="absolute right-2 top-2 cursor-pointer rounded-full bg-black/75 p-1.5 text-zinc-200 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-[#090b0f] px-3 py-3 text-xs font-medium text-zinc-300 hover:border-cyan-500/60 hover:text-cyan-300"
                >
                  <Camera className="h-4 w-4" />
                  Upload Receipt Photo
                </button>
              )}
            </div>

            {statusMsg && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  statusMsg.tone === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={!activeDevice || logFuelMutation.isPending}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-[#090b0f] transition hover:bg-cyan-300 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {logFuelMutation.isPending ? 'Saving...' : 'Save Fuel Entry'}
            </button>
          </form>

          {/* History List */}
          <div className="rounded-2xl border border-zinc-800/80 bg-[#10141a] p-5 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
                Detailed Fillings History ({logs.length})
              </h2>
            </div>

            {isLoading ? (
              <div className="py-12 text-center text-sm text-zinc-500">
                Loading fuel history...
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-800 py-12 text-center text-sm text-zinc-500">
                No fuel entries logged yet for this vehicle.
              </div>
            ) : (
              <div className="space-y-3">
                {logs.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800/80 bg-[#151922]/75 p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {item.receiptImage ? (
                        <button
                          type="button"
                          onClick={() => setPreviewLog(item)}
                          className="h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-zinc-700 hover:border-cyan-400"
                        >
                          <img
                            src={item.receiptImage}
                            alt="Receipt"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-[#090b0f] text-zinc-600">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                            {item.eventType.replace('_', ' ')}
                          </span>
                          <span className="font-mono-tabular text-xs text-zinc-400">
                            {formatDateTime(item.recordedAt)}
                          </span>
                        </div>
                        <div className="font-mono-tabular mt-1 flex flex-wrap items-center gap-3 text-sm font-semibold text-white">
                          <span className="text-emerald-300">
                            +{item.litersAdded.toFixed(2)} L
                          </span>
                          <span className="text-zinc-400">
                            Tank: {item.tankLevelAfterL.toFixed(1)} L
                          </span>
                          <span className="text-zinc-400">
                            Odo: {Math.round(item.odometerKm).toLocaleString()} km
                          </span>
                        </div>
                        {(item.locationName ||
                          (item.lat != null && item.lon != null)) && (
                          <div className="mt-1">
                            {item.lat != null && item.lon != null ? (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${item.lat},${item.lon}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 hover:underline"
                              >
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span>
                                  {item.locationName ??
                                    `${item.lat.toFixed(4)}, ${item.lon.toFixed(4)}`}
                                </span>
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-cyan-300">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {item.locationName}
                              </span>
                            )}
                          </div>
                        )}
                        {item.note && (
                          <p className="mt-1 truncate text-xs text-zinc-400">
                            {item.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="font-mono-tabular text-right">
                        <div className="text-sm font-bold text-amber-300">
                          {item.totalCost != null
                            ? item.totalCost.toFixed(2)
                            : '--'}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {item.pricePerLiter != null
                            ? `${item.pricePerLiter.toFixed(2)} / L`
                            : 'No price'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Delete fuel log"
                        className="cursor-pointer rounded-lg border border-zinc-800 bg-[#090b0f] p-2 text-zinc-400 hover:border-rose-500/50 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Receipt Lightbox */}
      {previewLog?.receiptImage && (
        <div
          onClick={() => setPreviewLog(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl border border-zinc-700 bg-[#10141a] p-3"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs text-zinc-300">
                {formatDateTime(previewLog.recordedAt)} · +
                {previewLog.litersAdded.toFixed(2)} L
              </span>
              <button
                type="button"
                onClick={() => setPreviewLog(null)}
                className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewLog.receiptImage}
              alt="Fuel receipt full size"
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
