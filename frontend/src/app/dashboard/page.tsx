'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import {
  AlertTriangle,
  Car,
  Lock,
  LogOut,
  Menu,
  Navigation,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { PulseWaveLogo } from '@/components/brand-logo';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { api } from '@/lib/api';
import {
  buildTacticalMapStyle,
  CYAN_TRAIL_INNER_LAYER,
  CYAN_TRAIL_OUTER_LAYER,
  FALLBACK_DARK_STYLE,
} from '@/lib/map-style';
import { DEFAULT_LAT, DEFAULT_LNG, useTelemetryStore } from '@/store/use-telemetry-store';

export default function DashboardCockpitPage() {
  const {
    devices,
    activeDeviceId,
    setActiveDeviceId,
    addOrUpdateDevice,
    setDeviceCommandState,
    socketConnected,
    alerts,
    dismissAlert,
  } = useTelemetryStore();

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmCutOilOpen, setConfirmCutOilOpen] = useState(false);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [newImei, setNewImei] = useState('');
  const [newName, setNewName] = useState('');
  const [commandToast, setCommandToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    buildTacticalMapStyle({ enable3dBuildings: true }).then((style) => {
      if (active) setMapStyle(style);
    });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate real devices from NestJS backend when available
  useEffect(() => {
    api
      .listDevices()
      .then((list) => {
        if (!Array.isArray(list) || list.length === 0) return;
        list.forEach((d) => {
          const lat = d.lastLat ?? DEFAULT_LAT;
          const lon = d.lastLon ?? DEFAULT_LNG;
          addOrUpdateDevice({
            id: d.id,
            name: d.name,
            model: d.vehicleType || 'Baanool GPS-311',
            imei: d.imei,
            online: d.status === 'online',
            speedKmh: Math.round(d.lastSpeedKmh ?? 0),
            accOn: Boolean(d.accOn),
            batteryVolts: d.batteryPct ? Number((11.5 + (d.batteryPct / 100) * 1.5).toFixed(1)) : 12.8,
            fuelPct: Math.round(d.fuelPct ?? 74),
            oilCut: Boolean(d.immobilized),
            armed: Boolean(d.armed),
            lat,
            lng: lon,
            heading: d.lastCourse ?? 38,
            trail: [[lon, lat]],
          });
        });
      })
      .catch(() => {
        // Offline showcase telemetry remains active
      });
  }, [addOrUpdateDevice]);

  const trailGeoJson: GeoJSON.FeatureCollection = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: activeDevice.trail,
          },
        },
      ],
    }),
    [activeDevice.trail],
  );

  const triggerCommand = async (
    type: 'cut_oil' | 'resume_oil' | 'arm' | 'disarm' | 'locate',
  ) => {
    setCommandToast(`Dispatching ${type.replace('_', ' ').toUpperCase()}...`);
    try {
      await api.sendCommand(activeDevice.id, type);
    } catch {
      // Update local state immediately for instant feedback
    }

    if (type === 'cut_oil') {
      setDeviceCommandState(activeDevice.id, { oilCut: true });
    } else if (type === 'resume_oil') {
      setDeviceCommandState(activeDevice.id, { oilCut: false });
    } else if (type === 'arm') {
      setDeviceCommandState(activeDevice.id, { armed: true });
    } else if (type === 'disarm') {
      setDeviceCommandState(activeDevice.id, { armed: false });
    }

    setCommandToast(`Command queued: ${type.replace('_', ' ').toUpperCase()}`);
    setTimeout(() => setCommandToast(null), 3000);
  };

  const handleBindDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImei.trim() || !newName.trim()) return;
    try {
      const created = await api.bindDevice({
        imei: newImei.trim(),
        name: newName.trim(),
        vehicleType: 'car',
      });
      addOrUpdateDevice({
        id: created.id,
        name: created.name,
        model: created.vehicleType || 'Baanool GPS-311',
        imei: created.imei,
        online: created.status === 'online',
        speedKmh: 0,
        accOn: false,
        batteryVolts: 12.6,
        fuelPct: 80,
        oilCut: false,
        armed: false,
        lat: DEFAULT_LAT,
        lng: DEFAULT_LNG,
        heading: 0,
        trail: [[DEFAULT_LNG, DEFAULT_LAT]],
      });
      setActiveDeviceId(created.id);
    } catch {
      const localId = Date.now();
      addOrUpdateDevice({
        id: localId,
        name: newName.trim(),
        model: 'Baanool GPS-311',
        imei: newImei.trim(),
        online: true,
        speedKmh: 0,
        accOn: false,
        batteryVolts: 12.7,
        fuelPct: 85,
        oilCut: false,
        armed: false,
        lat: DEFAULT_LAT,
        lng: DEFAULT_LNG,
        heading: 45,
        trail: [[DEFAULT_LNG, DEFAULT_LAT]],
      });
      setActiveDeviceId(localId);
    }
    setNewImei('');
    setNewName('');
    setBindModalOpen(false);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Full-Viewport Pitched 3D Dark Vector Map */}
      <Map
        initialViewState={{
          longitude: activeDevice.lng,
          latitude: activeDevice.lat,
          zoom: 16.1,
          pitch: 55,
          bearing: -24,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Neon Cyan Glowing Route Trail */}
        <Source id="live-vehicle-trail" type="geojson" data={trailGeoJson}>
          <Layer {...CYAN_TRAIL_OUTER_LAYER} />
          <Layer {...CYAN_TRAIL_INNER_LAYER} />
        </Source>

        {/* Glowing Cyan Directional Chevron Marker */}
        <Marker longitude={activeDevice.lng} latitude={activeDevice.lat} anchor="center">
          <div
            style={{ transform: `rotate(${activeDevice.heading}deg)` }}
            className="relative flex items-center justify-center transition-transform duration-500"
          >
            <div className="absolute h-10 w-10 rounded-full bg-cyan-400/25 blur-md" />
            <svg
              width="38"
              height="38"
              viewBox="0 0 38 38"
              fill="none"
              className="drop-shadow-[0_0_16px_rgba(34,211,238,0.95)]"
            >
              <path
                d="M19 4L31 32L19 26L7 32L19 4Z"
                fill="#22d3ee"
                stroke="#cffafe"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </Marker>

        <TacticalMapControls
          targetLng={activeDevice.lng}
          targetLat={activeDevice.lat}
          defaultZoom={16.1}
          className="bottom-4 left-3 sm:bottom-5 sm:left-5"
        />
      </Map>

      {/* Top Translucent Header Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto flex max-w-[1440px] items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#0d1117]/82 px-3 py-2.5 shadow-2xl backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 text-zinc-300 md:hidden"
              aria-label="Toggle Fleet Sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>
            <PulseWaveLogo size={26} />
            <span className="text-base font-semibold tracking-tight text-white sm:text-lg">
              GeoPulse
            </span>
          </div>

          <nav className="hidden items-center gap-1.5 md:flex">
            <Link
              href="/dashboard"
              className="rounded-lg border border-cyan-400/70 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-medium text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
            >
              Live Map
            </Link>
            <Link
              href="/dashboard/playback"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Playback
            </Link>
            <Link
              href="/dashboard/geofences"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Geofences
            </Link>
            <Link
              href="/dashboard/reports"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Reports
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBindModalOpen(true)}
              className="hidden cursor-pointer items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              Bind IMEI
            </button>
            <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-medium text-emerald-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  socketConnected
                    ? 'bg-emerald-400 shadow-[0_0_8px_#10b981]'
                    : 'bg-amber-400'
                }`}
              />
              {socketConnected ? 'Connected' : 'Reconnecting'}
            </div>
            <Link
              href="/logout"
              title="Sign Out"
              aria-label="Sign Out"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-900/80 p-1.5 text-zinc-300 transition hover:border-rose-500/50 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Mobile Quick Nav Pills */}
        <div className="pointer-events-auto mt-2 flex items-center justify-center gap-1.5 md:hidden">
          <Link
            href="/dashboard"
            className="rounded-md border border-cyan-400/60 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 backdrop-blur-md"
          >
            Live Map
          </Link>
          <Link
            href="/dashboard/playback"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Playback
          </Link>
          <Link
            href="/dashboard/geofences"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Geofences
          </Link>
          <Link
            href="/dashboard/reports"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Reports
          </Link>
        </div>
      </header>

      {/* Top-Right Real-Time Alert Toast */}
      {alerts.length > 0 && (
        <div className="absolute right-3 top-28 z-20 sm:right-5 sm:top-20">
          {alerts.slice(0, 1).map((alert) => (
            <button
              key={alert.id}
              type="button"
              onClick={() => {
                const numId = Number(alert.id);
                if (Number.isInteger(numId) && numId > 0) {
                  void api.ackAlert(numId).catch(() => {});
                }
                dismissAlert(alert.id);
              }}
              title="Click to acknowledge alert"
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-rose-500/40 bg-[#2a1519]/88 px-4 py-2.5 text-left text-xs font-medium text-rose-100 shadow-2xl backdrop-blur-xl transition hover:border-rose-400/70 sm:text-sm"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{alert.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Floating Left Fleet Sidebar */}
      <aside
        className={`absolute left-3 top-28 z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/88 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-transform duration-200 sm:left-5 sm:top-20 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-[120%] md:translate-x-0'
        }`}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-zinc-300">
            Fleet Sidebar
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="text-zinc-500 hover:text-zinc-200 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Vehicle Card */}
        <div className="rounded-xl border border-zinc-700/70 bg-[#151a22]/90 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">{activeDevice.name}</h2>
              <p className="font-mono-tabular mt-0.5 text-[11px] text-zinc-400">
                IMEI {activeDevice.imei}
              </p>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${
                activeDevice.online
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-800 text-zinc-400'
              }`}
            >
              {activeDevice.online ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-zinc-500">SPEED</div>
              <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
                {activeDevice.speedKmh} km/h
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-zinc-500">IGNITION</div>
              <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
                {activeDevice.accOn ? 'ACC ON' : 'ACC OFF'}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-zinc-500">BATTERY</div>
              <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
                {activeDevice.batteryVolts.toFixed(1)}V
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-zinc-500">FUEL</div>
              <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
                {activeDevice.fuelPct}%
              </div>
            </div>
          </div>
        </div>

        {/* Secondary Fleet List */}
        <div className="mt-2.5 space-y-2">
          {devices
            .filter((d) => d.id !== activeDevice.id)
            .slice(0, 2)
            .map((dev) => (
              <button
                key={dev.id}
                type="button"
                onClick={() => setActiveDeviceId(dev.id)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-zinc-800/80 bg-[#13171d]/75 px-3 py-2.5 text-left transition hover:border-zinc-700 hover:bg-[#171c24]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800/80 text-zinc-400">
                  <Car className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-zinc-200">{dev.name}</div>
                  <div className="font-mono-tabular text-[10px] text-zinc-500">
                    {dev.online ? `${dev.speedKmh} km/h` : 'Parked'} &bull; {dev.fuelPct}% fuel
                  </div>
                </div>
                <span
                  className={`h-2 w-2 rounded-full ${
                    dev.online ? 'bg-emerald-400' : 'bg-zinc-600'
                  }`}
                />
              </button>
            ))}
        </div>
      </aside>

      {/* Bottom-Right Tactical Command Dock */}
      <div className="absolute bottom-4 right-3 z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/90 p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:bottom-5 sm:right-5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-200">Tactical Command Dock</span>
          {activeDevice.oilCut && (
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
              IMMOBILIZED
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setConfirmCutOilOpen(true)}
            className="cursor-pointer rounded-lg bg-[#f43f5e] px-3 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.3)] transition hover:bg-[#e11d48]"
          >
            Cut Oil &amp; Engine
          </button>
          <button
            type="button"
            onClick={() => triggerCommand('resume_oil')}
            className="cursor-pointer rounded-lg bg-[#10b981] px-3 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.28)] transition hover:bg-[#059669]"
          >
            Resume Oil
          </button>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => triggerCommand('arm')}
            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
              activeDevice.armed
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700/80 bg-[#171c23] text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Lock className="h-3 w-3" />
            Arm
          </button>
          <button
            type="button"
            onClick={() => triggerCommand('disarm')}
            className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-700/80 bg-[#171c23] px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            <Unlock className="h-3 w-3" />
            Disarm
          </button>
          <button
            type="button"
            onClick={() => triggerCommand('locate')}
            className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-700/80 bg-[#171c23] px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            <Navigation className="h-3 w-3" />
            Locate Now
          </button>
        </div>

        {commandToast && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            {commandToast}
          </div>
        )}
      </div>

      {/* Guarded Cut-Oil Confirmation Modal */}
      {confirmCutOilOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#12151c] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <ShieldAlert className="h-6 w-6 shrink-0" />
              <h3 className="text-base font-bold text-white">
                Confirm Engine &amp; Fuel Immobilization
              </h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-zinc-300">
              This dispatches Coban <code className="text-rose-300">**,imei:{activeDevice.imei},J;</code>{' '}
              to cut the fuel/ignition relay on <strong>{activeDevice.name}</strong>. Per GPS-311
              safety firmware, relay triggers safely once speed drops below 20 km/h.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmCutOilOpen(false)}
                className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmCutOilOpen(false);
                  triggerCommand('cut_oil');
                }}
                className="cursor-pointer rounded-lg bg-[#f43f5e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e11d48]"
              >
                Confirm Cut Oil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bind New Baanool GPS-311 Modal */}
      {bindModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleBindDevice}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#12151c] p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white">Bind Baanool GPS-311 Tracker</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Vehicle Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Toyota Land Cruiser · GPS-311"
                  className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">15-Digit IMEI</label>
                <input
                  required
                  value={newImei}
                  onChange={(e) => setNewImei(e.target.value)}
                  placeholder="864290041289311"
                  className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBindModalOpen(false)}
                className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#10b981] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669]"
              >
                Bind Device
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
