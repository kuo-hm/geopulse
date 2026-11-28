'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bell,
  Calendar,
  Car,
  ChevronDown,
  Download,
  FileBarChart2,
  Fuel,
  LayoutDashboard,
  MapPin,
  Menu,
  MoreHorizontal,
  Settings,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PulseWaveLogo } from '@/components/brand-logo';
import { api, type ApiSummaryReport, type ApiTripSegment } from '@/lib/api';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
  type TripLogRow,
  useTelemetryStore,
  type VehicleTelemetry,
} from '@/store/use-telemetry-store';

const SIDEBAR_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, active: false },
  { label: 'Live Map', href: '/dashboard', icon: MapPin, active: false },
  { label: 'Vehicles', href: '/dashboard', icon: Car, active: false },
  { label: 'Consumption', href: '/dashboard/reports', icon: Fuel, active: false },
  { label: 'Telemetry', href: '/dashboard/playback', icon: Activity, active: false },
  { label: 'Reports', href: '/dashboard/reports', icon: FileBarChart2, active: true },
  { label: 'Alerts', href: '/dashboard', icon: Bell, active: false },
  { label: 'Settings', href: '/dashboard/geofences', icon: Settings, active: false },
];

function formatDurationMin(mins: number): string {
  const total = Math.max(0, Math.round(mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export default function ReportsPage() {
  const { devices, activeDeviceId, setActiveDeviceId, setDevices } = useTelemetryStore();
  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [summary, setSummary] = useState<ApiSummaryReport | null>(null);
  const [trips, setTrips] = useState<ApiTripSegment[]>([]);

  useEffect(() => {
    if (devices.length > 0) return;
    api
      .listDevices()
      .then((list) => {
        if (!Array.isArray(list) || list.length === 0) return;
        const mapped: VehicleTelemetry[] = list.map((d) => ({
          id: d.id,
          name: d.name,
          model: d.vehicleType || 'Baanool GPS-311',
          vehicleType: d.vehicleType ?? 'car',
          plateNumber: d.plateNumber ?? null,
          overspeedKmh: d.overspeedKmh ?? null,
          imei: d.imei,
          online: d.status === 'online',
          speedKmh: Math.round(d.lastSpeedKmh ?? 0),
          accOn: Boolean(d.accOn),
          batteryPct: d.batteryPct ?? undefined,
          externalVoltageV: d.externalVoltageV ?? null,
          externalPowerConnected: d.externalPowerConnected ?? null,
          fuelPct: Math.round(d.fuelPct ?? 0),
          oilCut: Boolean(d.immobilized),
          armed: Boolean(d.armed),
          lat: d.lastLat ?? DEFAULT_LAT,
          lng: d.lastLon ?? DEFAULT_LNG,
          heading: d.lastCourse ?? 0,
          trail: [[d.lastLon ?? DEFAULT_LNG, d.lastLat ?? DEFAULT_LAT]],
        }));
        setDevices(mapped);
      })
      .catch(() => {});
  }, [devices.length, setDevices]);

  useEffect(() => {
    if (!activeDevice) {
      setSummary(null);
      setTrips([]);
      return;
    }
    let cancelled = false;
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    Promise.all([
      api.getSummary(activeDevice.id, from, to),
      api.getTrips(activeDevice.id, from, to),
    ])
      .then(([sumRes, tripRes]) => {
        if (cancelled) return;
        setSummary(sumRes);
        setTrips(tripRes.trips ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setSummary(null);
        setTrips([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDevice]);

  const weeklyAnalytics = useMemo(() => {
    const days: Array<{
      key: string;
      day: string;
      distance: number;
      fuel: number;
      speed: number;
      idle: number;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 3600 * 1000);
      const key = d.toISOString().slice(0, 10);
      const day = d.toLocaleDateString(undefined, { weekday: 'short' });
      days.push({ key, day, distance: 0, fuel: 0, speed: 0, idle: 0 });
    }
    for (const t of trips) {
      const key = new Date(t.startTime).toISOString().slice(0, 10);
      const bucket = days.find((b) => b.key === key);
      if (bucket) {
        bucket.distance = Number((bucket.distance + t.distanceKm).toFixed(1));
        bucket.fuel = Number((bucket.fuel + t.estimatedFuelL).toFixed(1));
        bucket.speed = Math.max(bucket.speed, Math.round(t.maxSpeedKmh));
        bucket.idle = Math.round(bucket.idle + t.durationMin);
      }
    }
    return days;
  }, [trips]);

  const tripRows: TripLogRow[] = useMemo(
    () =>
      trips.map((t, idx) => ({
        id: `${t.startTime}-${idx}`,
        startTime: formatShortTime(t.startTime),
        endTime: formatShortTime(t.endTime),
        route: `${t.startLat.toFixed(4)}, ${t.startLon.toFixed(4)} → ${t.endLat.toFixed(4)}, ${t.endLon.toFixed(4)}`,
        distanceKm: Number(t.distanceKm.toFixed(1)),
        avgSpeed: Math.round(t.avgSpeedKmh),
        maxSpeed: Math.round(t.maxSpeedKmh),
        fuelUsedL: Number(t.estimatedFuelL.toFixed(1)),
        duration: formatDurationMin(t.durationMin),
        status: t.distanceKm > 0.05 ? 'Completed' : 'Idle Stop',
      })),
    [trips],
  );

  const handleExportCsv = () => {
    const csvRows = [
      ['Start Time', 'End Time', 'Route', 'Distance (km)', 'Avg/Max Speed', 'Fuel (L)', 'Duration', 'Status'],
      ...tripRows.map((r) => [
        r.startTime,
        r.endTime,
        r.route,
        String(r.distanceKm),
        `${r.avgSpeed} / ${r.maxSpeed} km/h`,
        String(r.fuelUsedL),
        r.duration,
        r.status,
      ]),
    ];
    const csvContent = csvRows.map((row) => row.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `geopulse-report-${activeDevice?.imei ?? 'fleet'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Left Vertical App Sidebar (Desktop) */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-zinc-800/80 bg-[#0d0f13] p-4 lg:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 border border-emerald-500/40">
            <PulseWaveLogo size={20} />
          </div>
          <span className="text-lg font-semibold tracking-tight text-white">GeoPulse</span>
        </Link>

        <nav className="space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition ${
                  item.active
                    ? 'bg-zinc-800/90 text-white shadow-inner'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <Icon className={`h-4 w-4 ${item.active ? 'text-white' : 'text-zinc-500'}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-zinc-800 bg-[#0d0f13] p-4">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PulseWaveLogo size={22} />
                <span className="text-base font-semibold text-white">GeoPulse</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      item.active ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Analytics Content */}
      <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1320px]">
          {/* Header Row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Fuel &amp; Traject Reports
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#14171d] px-3 py-2 text-xs text-zinc-300 hover:border-zinc-700"
              >
                <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                Nov 14 - Nov 20, 2026
                <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
              </button>

              <div className="relative">
                <select
                  value={activeDevice?.id ?? ''}
                  disabled={devices.length === 0}
                  onChange={(e) => setActiveDeviceId(Number(e.target.value))}
                  className="appearance-none rounded-lg border border-zinc-800 bg-[#14171d] py-2 pl-7 pr-8 text-xs font-medium text-zinc-200 outline-none hover:border-zinc-700 disabled:opacity-60"
                >
                  {devices.length === 0 ? (
                    <option value="">No vehicles</option>
                  ) : (
                    devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))
                  )}
                </select>
                <span className="pointer-events-none absolute left-2.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-400" />
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700/80 bg-[#1a1e26] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="text-xs font-medium text-zinc-400">Total Distance</div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
                {(summary?.totalDistanceKm ?? 0).toFixed(1)} km
              </div>
              <div className="mt-1.5 text-xs font-medium text-emerald-400">
                {summary?.tripCount ?? 0} trips (7d)
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="text-xs font-medium text-zinc-400">Est. Fuel Used</div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
                {(summary?.estimatedFuelL ?? 0).toFixed(1)} L
              </div>
              <div className="mt-1.5 text-xs text-zinc-500">
                Est. cost: ${(summary?.estimatedFuelCost ?? 0).toFixed(2)}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="text-xs font-medium text-zinc-400">Max Speed</div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
                {Math.round(summary?.maxSpeedKmh ?? 0)} km/h
              </div>
              <div className="mt-1.5 text-xs text-zinc-500">
                Overspeed alerts: {summary?.overspeedCount ?? 0}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="text-xs font-medium text-zinc-400">Engine Hours</div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
                {formatDurationMin(summary?.totalDriveMin ?? 0)}
              </div>
              <div className="mt-1.5 text-xs text-zinc-500">
                Stops: {formatDurationMin(summary?.totalStopMin ?? 0)}
              </div>
            </div>
          </div>

          {/* Dual Recharts Analytics Cards */}
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Daily Fuel Consumption &amp; Distance
                </h2>
                <MoreHorizontal className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={weeklyAnalytics}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="distFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.04} />
                      </linearGradient>
                      <linearGradient id="fuelFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis
                      dataKey="day"
                      stroke="#52525b"
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#52525b"
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#181b22',
                        border: '1px solid #27272a',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#f4f4f5',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="distance"
                      name="Distance (km)"
                      stroke="#34d399"
                      strokeWidth={2.2}
                      fill="url(#distFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="fuel"
                      name="Fuel (L)"
                      stroke="#22d3ee"
                      strokeWidth={2.2}
                      fill="url(#fuelFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Speed Profile &amp; Idle Time
                </h2>
                <MoreHorizontal className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={weeklyAnalytics}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis
                      dataKey="day"
                      stroke="#52525b"
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#52525b"
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#181b22',
                        border: '1px solid #27272a',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#f4f4f5',
                      }}
                    />
                    <Bar
                      dataKey="speed"
                      name="Peak Speed (km/h)"
                      fill="#22d3ee"
                      radius={[4, 4, 0, 0]}
                      barSize={12}
                    />
                    <Bar
                      dataKey="idle"
                      name="Idle / Cruise (min)"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      barSize={12}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Trip & Stop Log Table */}
          <div className="mt-5 rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Trip &amp; Stop Log</h2>
              <MoreHorizontal className="h-4 w-4 text-zinc-500" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400">
                    <th className="pb-3 font-medium">Start Time</th>
                    <th className="pb-3 font-medium">End Time</th>
                    <th className="pb-3 font-medium">Origin &rarr; Destination</th>
                    <th className="pb-3 font-medium">Distance</th>
                    <th className="pb-3 font-medium">Avg/Max Speed</th>
                    <th className="pb-3 font-medium">Fuel Used</th>
                    <th className="pb-3 font-medium">Duration</th>
                    <th className="pb-3 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {tripRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-zinc-500">
                        No recorded trips for this vehicle in the last 7 days.
                      </td>
                    </tr>
                  ) : (
                    tripRows.map((row) => (
                    <tr key={row.id} className="hover:bg-zinc-900/50">
                      <td className="font-mono-tabular py-3 text-zinc-300">{row.startTime}</td>
                      <td className="font-mono-tabular py-3 text-zinc-300">{row.endTime}</td>
                      <td className="py-3 text-zinc-100">{row.route}</td>
                      <td className="font-mono-tabular py-3 text-zinc-300">
                        {row.distanceKm.toFixed(1)} km
                      </td>
                      <td className="font-mono-tabular py-3 text-zinc-300">
                        {row.avgSpeed} / {row.maxSpeed} km/h
                      </td>
                      <td className="font-mono-tabular py-3 text-zinc-300">
                        {row.fuelUsedL.toFixed(1)} L
                      </td>
                      <td className="font-mono-tabular py-3 text-zinc-300">{row.duration}</td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-md border px-2.5 py-0.5 text-[11px] font-medium ${
                            row.status === 'Completed'
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                              : 'border-zinc-700 bg-zinc-800/80 text-zinc-300'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
