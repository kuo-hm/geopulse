'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import {
  AlertTriangle,
  Car,
  Globe,
  Layers,
  Lock,
  LogOut,
  Menu,
  Navigation,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { PulseWaveLogo } from '@/components/brand-logo';
import { CobanCommandModal } from '@/components/coban-command-modal';
import { FuelModal } from '@/components/fuel-modal';
import { MaintenanceModal } from '@/components/maintenance-modal';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { VehicleMarker } from '@/components/vehicle-marker';
import { api, type CobanCommandType } from '@/lib/api';
import {
  buildMapStyle,
  CYAN_TRAIL_INNER_LAYER,
  CYAN_TRAIL_OUTER_LAYER,
  FALLBACK_DARK_STYLE,
} from '@/lib/map-style';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
  type MapLayerMode,
  type MarkerStyleMode,
  useTelemetryStore,
  type VehicleTelemetry,
  type VehicleType,
} from '@/store/use-telemetry-store';

export default function DashboardCockpitPage() {
  const {
    devices,
    activeDeviceId,
    setActiveDeviceId,
    setDevices,
    addOrUpdateDevice,
    removeDevice,
    setDeviceCommandState,
    socketConnected,
    alerts,
    lastReceivedEvent,
    setAlerts,
    dismissAlert,
    markerStyle,
    setMarkerStyle,
    mapLayer,
    setMapLayer,
  } = useTelemetryStore();

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmCutOilOpen, setConfirmCutOilOpen] = useState(false);
  const [commandsModalOpen, setCommandsModalOpen] = useState(false);
  const [commandsModalTab, setCommandsModalTab] = useState<'presets' | 'send' | 'history'>('presets');
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
  const [maintenanceBadge, setMaintenanceBadge] = useState<{ overdue: number; dueSoon: number } | null>(null);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [newImei, setNewImei] = useState('');
  const [newName, setNewName] = useState('');
  const [newPlate, setNewPlate] = useState('');
  const [newType, setNewType] = useState<VehicleType>('car');
  const [bindError, setBindError] = useState<string | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editType, setEditType] = useState<VehicleType>('car');
  const [editOverspeed, setEditOverspeed] = useState('');
  const [editOdometer, setEditOdometer] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [commandToast, setCommandToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    buildMapStyle(mapLayer, { enable3dBuildings: true }).then((style) => {
      if (active) setMapStyle(style);
    });
    return () => {
      active = false;
    };
  }, [mapLayer]);

  // Hydrate real devices and alerts from NestJS backend
  useEffect(() => {
    api
      .listDevices()
      .then((list) => {
        if (!Array.isArray(list)) return;
        const mapped: VehicleTelemetry[] = list.map((d) => {
          const lat = d.lastLat ?? DEFAULT_LAT;
          const lon = d.lastLon ?? DEFAULT_LNG;
          return {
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
            fuelRemainingL: d.fuelRemainingL ?? null,
            fuelTankCapacityL: d.fuelTankCapacityL ?? 15,
            fuelLPer100Km: d.fuelLPer100Km ?? 4.2,
            fuelPricePerLiter: d.fuelPricePerLiter ?? 1.5,
            fuelProfile: d.fuelProfile ?? 'voge_cu525',
            riderCargoKg: d.riderCargoKg ?? 145,
            lowFuelThresholdPct: d.lowFuelThresholdPct ?? 20,
            lowFuelAlertState: d.lowFuelAlertState ?? 'ok',
            odometerKm: d.odometerKm ?? 0,
            oilCut: Boolean(d.immobilized),
            armed: Boolean(d.armed),
            activePreset: d.activePreset ?? 'balanced',
            reportIntervalS: d.reportIntervalS ?? 30,
            sleepMode: d.sleepMode ?? 'shock',
            angleUploadDeg: d.angleUploadDeg ?? 30,
            shockSensitivity: d.shockSensitivity ?? 2,
            moveRadiusM: d.moveRadiusM ?? 200,
            distanceTrackingM: d.distanceTrackingM ?? null,
            lowVoltageAlarmV: d.lowVoltageAlarmV ?? 11.8,
            timezoneOffset: d.timezoneOffset ?? '+0',
            lastStatusRaw: d.lastStatusRaw ?? null,
            lastStatusAt: d.lastStatusAt ?? null,
            settingsSyncedAt: d.settingsSyncedAt ?? null,
            lat,
            lng: lon,
            heading: d.lastCourse ?? 0,
            trail: [[lon, lat]],
          };
        });
        setDevices(mapped);
      })
      .catch(() => {
        // Keep current list on transient network error
      });

    api
      .listAlerts()
      .then((res) => {
        if (!Array.isArray(res?.items)) return;
        setAlerts(
          res.items.map((a) => ({
            id: String(a.id),
            title: a.message,
            severity: a.severity === 'critical' ? 'critical' : 'warning',
          })),
        );
      })
      .catch(() => {});
  }, [setDevices, setAlerts]);

  const trailGeoJson: GeoJSON.FeatureCollection = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: activeDevice
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: activeDevice.trail,
              },
            },
          ]
        : [],
    }),
    [activeDevice],
  );

  const triggerCommand = async (
    type: CobanCommandType,
    params?: Record<string, unknown>,
  ) => {
    if (!activeDevice) return;
    setCommandToast(`Dispatching ${type.replace(/_/g, ' ').toUpperCase()}...`);
    try {
      await api.sendCommand(activeDevice.id, type, params);
      if (type === 'cut_oil') {
        setDeviceCommandState(activeDevice.id, { oilCut: true });
      } else if (type === 'resume_oil') {
        setDeviceCommandState(activeDevice.id, { oilCut: false });
      } else if (type === 'arm') {
        setDeviceCommandState(activeDevice.id, { armed: true });
      } else if (type === 'disarm') {
        setDeviceCommandState(activeDevice.id, { armed: false });
      }
      setCommandToast(`Command queued: ${type.replace(/_/g, ' ').toUpperCase()}`);
    } catch (err) {
      setCommandToast(
        err instanceof Error ? err.message : `Failed to queue ${type.replace(/_/g, ' ')}`,
      );
    }
    setTimeout(() => setCommandToast(null), 3500);
  };

  const handleBindDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImei.trim() || !newName.trim()) return;
    setBindError(null);
    try {
      const created = await api.bindDevice({
        imei: newImei.trim(),
        name: newName.trim(),
        ...(newPlate.trim() ? { plateNumber: newPlate.trim() } : {}),
        vehicleType: newType,
      });
      addOrUpdateDevice({
        id: created.id,
        name: created.name,
        model: created.vehicleType || 'Baanool GPS-311',
        vehicleType: created.vehicleType ?? newType,
        plateNumber: created.plateNumber ?? null,
        overspeedKmh: created.overspeedKmh ?? null,
        imei: created.imei,
        online: created.status === 'online',
        speedKmh: Math.round(created.lastSpeedKmh ?? 0),
        accOn: Boolean(created.accOn),
        batteryPct: created.batteryPct ?? undefined,
        externalVoltageV: created.externalVoltageV ?? null,
        externalPowerConnected: created.externalPowerConnected ?? null,
        fuelPct: Math.round(created.fuelPct ?? 0),
        oilCut: Boolean(created.immobilized),
        armed: Boolean(created.armed),
        activePreset: created.activePreset ?? 'balanced',
        reportIntervalS: created.reportIntervalS ?? 30,
        sleepMode: created.sleepMode ?? 'shock',
        angleUploadDeg: created.angleUploadDeg ?? 30,
        shockSensitivity: created.shockSensitivity ?? 2,
        moveRadiusM: created.moveRadiusM ?? 200,
        distanceTrackingM: created.distanceTrackingM ?? null,
        lowVoltageAlarmV: created.lowVoltageAlarmV ?? 11.8,
        timezoneOffset: created.timezoneOffset ?? '+0',
        lastStatusRaw: created.lastStatusRaw ?? null,
        lastStatusAt: created.lastStatusAt ?? null,
        settingsSyncedAt: created.settingsSyncedAt ?? null,
        lat: created.lastLat ?? DEFAULT_LAT,
        lng: created.lastLon ?? DEFAULT_LNG,
        heading: created.lastCourse ?? 0,
        trail: [[created.lastLon ?? DEFAULT_LNG, created.lastLat ?? DEFAULT_LAT]],
      });
      setActiveDeviceId(created.id);
      setNewImei('');
      setNewName('');
      setNewPlate('');
      setNewType('car');
      setBindModalOpen(false);
    } catch (err) {
      setBindError(err instanceof Error ? err.message : 'Failed to bind device');
    }
  };

  const openEditModal = () => {
    if (!activeDevice) return;
    setEditName(activeDevice.name);
    setEditPlate(activeDevice.plateNumber ?? '');
    setEditType(activeDevice.vehicleType ?? 'car');
    setEditOverspeed(activeDevice.overspeedKmh ? String(activeDevice.overspeedKmh) : '');
    setEditOdometer(String(Math.round((activeDevice.odometerKm ?? 0) * 10) / 10));
    setEditError(null);
    setEditModalOpen(true);
  };

  const handleUpdateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDevice || !editName.trim()) return;
    setEditError(null);
    try {
      const overspeedNum = editOverspeed.trim() ? Number(editOverspeed.trim()) : undefined;
      const odometerNum = editOdometer.trim() ? Number(editOdometer.trim()) : undefined;
      const updated = await api.updateDevice(activeDevice.id, {
        name: editName.trim(),
        plateNumber: editPlate.trim() || undefined,
        vehicleType: editType,
        ...(overspeedNum && Number.isFinite(overspeedNum) ? { overspeedKmh: overspeedNum } : {}),
        ...(odometerNum != null && Number.isFinite(odometerNum) && odometerNum >= 0
          ? { odometerKm: odometerNum }
          : {}),
      });
      addOrUpdateDevice({
        ...activeDevice,
        name: updated.name,
        model: updated.vehicleType,
        vehicleType: updated.vehicleType,
        plateNumber: updated.plateNumber ?? null,
        overspeedKmh: updated.overspeedKmh ?? null,
        odometerKm: updated.odometerKm ?? activeDevice.odometerKm,
      });
      setEditModalOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update vehicle');
    }
  };

  const handleDeleteDevice = async () => {
    if (!activeDevice) return;
    setDeleteError(null);
    try {
      await api.deleteDevice(activeDevice.id);
      removeDevice(activeDevice.id);
      setDeleteModalOpen(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete vehicle');
    }
  };

  const targetLng = activeDevice?.lng ?? DEFAULT_LNG;
  const targetLat = activeDevice?.lat ?? DEFAULT_LAT;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Full-Viewport Pitched 3D Dark / Satellite Vector Map */}
      <Map
        initialViewState={{
          longitude: targetLng,
          latitude: targetLat,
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

        {/* Selectable Vehicle Marker (3D Vehicles / Motorcycles / Arrow) */}
        {activeDevice && (
          <Marker longitude={activeDevice.lng} latitude={activeDevice.lat} anchor="center">
            <VehicleMarker
              heading={activeDevice.heading}
              online={activeDevice.online}
              vehicleType={activeDevice.vehicleType}
              markerStyle={markerStyle}
              label={activeDevice.name}
            />
          </Marker>
        )}

        <TacticalMapControls
          targetLng={targetLng}
          targetLat={targetLat}
          defaultZoom={16.1}
          className="bottom-4 left-3 sm:bottom-5 sm:left-5"
        />
      </Map>

      {/* Map Layer & Marker Style Switcher */}
      <div className="pointer-events-auto absolute bottom-16 left-3 z-20 flex flex-wrap items-center gap-2 sm:bottom-16 sm:left-5">
        <div className="flex items-center gap-1 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 p-1 shadow-xl backdrop-blur-xl">
          <Globe className="ml-1.5 h-3.5 w-3.5 text-cyan-400" />
          {(['dark', 'satellite', 'hybrid'] as MapLayerMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapLayer(mode)}
              className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium capitalize transition ${
                mapLayer === mode
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 p-1 shadow-xl backdrop-blur-xl">
          <Layers className="ml-1.5 h-3.5 w-3.5 text-emerald-400" />
          {(
            [
              ['auto-3d', 'Auto 3D'],
              ['motorcycle', 'Moto 3D'],
              ['car', 'Car 3D'],
              ['truck', 'Truck 3D'],
              ['arrow', 'Arrow'],
            ] as [MarkerStyleMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMarkerStyle(mode)}
              className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                markerStyle === mode
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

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
            <Link
              href="/dashboard/maintenance"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Maintenance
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
          <Link
            href="/dashboard/maintenance"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Service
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

        {/* Active Vehicle Card or Empty State */}
        {activeDevice ? (
          <div className="rounded-xl border border-zinc-700/70 bg-[#151a22]/90 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-white">{activeDevice.name}</h2>
                <p className="font-mono-tabular mt-0.5 text-[11px] text-zinc-400">
                  IMEI {activeDevice.imei}
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
                  {activeDevice.vehicleType}
                  {activeDevice.plateNumber ? ` · ${activeDevice.plateNumber}` : ''}
                  {` · ${Math.round(activeDevice.odometerKm ?? 0).toLocaleString()} km`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Edit Vehicle"
                  aria-label="Edit Vehicle"
                  className="cursor-pointer rounded-md border border-zinc-700/80 bg-zinc-800/70 p-1 text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteModalOpen(true);
                  }}
                  title="Delete Vehicle"
                  aria-label="Delete Vehicle"
                  className="cursor-pointer rounded-md border border-zinc-700/80 bg-zinc-800/70 p-1 text-zinc-300 transition hover:border-rose-500/50 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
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
                <div className="text-[10px] font-medium tracking-wider text-zinc-500">
                  TRACKER BAT
                </div>
                <div className="font-mono-tabular mt-1 text-base font-semibold text-white">
                  {activeDevice.batteryPct != null ? `${activeDevice.batteryPct}%` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-[#0d1015]/90 p-2.5">
                <div className="text-[10px] font-medium tracking-wider text-zinc-500">
                  BIKE 12V
                </div>
                <div
                  className={`font-mono-tabular mt-1 text-sm font-semibold ${
                    activeDevice.externalPowerConnected === false
                      ? 'text-rose-400'
                      : 'text-emerald-300'
                  }`}
                >
                  {activeDevice.externalVoltageV != null
                    ? `${activeDevice.externalVoltageV.toFixed(1)}V`
                    : activeDevice.externalPowerConnected === false
                      ? 'POWER CUT'
                      : '12V OK'}
                </div>
                <div className="text-[10px] text-zinc-500">
                  Guard &lt; {(activeDevice.lowVoltageAlarmV ?? 11.8).toFixed(1)}V
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFuelModalOpen(true)}
              className="mt-2.5 w-full cursor-pointer rounded-lg border border-zinc-800 bg-[#0d1015]/85 px-2.5 py-2 text-left transition hover:border-cyan-500/40"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-300">
                  FUEL ·{' '}
                  <span
                    className={`font-mono-tabular ${
                      activeDevice.lowFuelAlertState === 'critical'
                        ? 'text-rose-400'
                        : activeDevice.lowFuelAlertState === 'low'
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                    }`}
                  >
                    {activeDevice.fuelRemainingL != null
                      ? `${activeDevice.fuelRemainingL.toFixed(1)}L / ${activeDevice.fuelTankCapacityL ?? 15}L (${activeDevice.fuelPct}%)`
                      : `${activeDevice.fuelPct}% · Set tank`}
                  </span>
                </span>
                <span className="font-mono-tabular text-[10px] text-zinc-400">
                  {activeDevice.fuelRemainingL != null && (activeDevice.fuelLPer100Km ?? 4.2) > 0
                    ? `~${Math.round((activeDevice.fuelRemainingL / (activeDevice.fuelLPer100Km ?? 4.2)) * 100)} km`
                    : 'Refill'}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full ${
                    activeDevice.lowFuelAlertState === 'critical'
                      ? 'bg-rose-500'
                      : activeDevice.lowFuelAlertState === 'low'
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, activeDevice.fuelPct))}%` }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setCommandsModalTab('presets');
                setCommandsModalOpen(true);
              }}
              className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-[#0d1015]/80 px-2.5 py-1.5 text-[11px] transition hover:border-cyan-500/40"
            >
              <span className="font-semibold uppercase tracking-wider text-cyan-300">
                {(activeDevice.activePreset ?? 'balanced').replace('_', ' ')}
              </span>
              <span className="font-mono-tabular text-zinc-400">
                {activeDevice.reportIntervalS ?? 30}s · {activeDevice.sleepMode ?? 'shock'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMaintenanceModalOpen(true)}
              className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-[#0d1015]/80 px-2.5 py-1.5 text-[11px] transition hover:border-cyan-500/40"
            >
              <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
                <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                Maintenance &amp; CU525 Specs
              </span>
              {maintenanceBadge && (maintenanceBadge.overdue > 0 || maintenanceBadge.dueSoon > 0) ? (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    maintenanceBadge.overdue > 0
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {maintenanceBadge.overdue > 0
                    ? `${maintenanceBadge.overdue} OVERDUE`
                    : `${maintenanceBadge.dueSoon} DUE`}
                </span>
              ) : (
                <span className="font-mono-tabular text-[10px] text-zinc-400">
                  {Math.round(activeDevice.odometerKm ?? 0).toLocaleString()} km
                </span>
              )}
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-700/80 bg-[#151a22]/60 p-4 text-center">
            <p className="text-xs text-zinc-400">No trackers bound yet.</p>
            <button
              type="button"
              onClick={() => setBindModalOpen(true)}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10b981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              <Plus className="h-3.5 w-3.5" />
              Bind IMEI
            </button>
          </div>
        )}

        {/* Secondary Fleet List */}
        {activeDevice && (
          <div className="mt-2.5 max-h-44 space-y-2 overflow-y-auto">
            {devices
              .filter((d) => d.id !== activeDevice.id)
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
        )}
      </aside>

      {/* Bottom-Right Tactical Command Dock */}
      {activeDevice && (
        <div className="absolute bottom-4 right-3 z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/90 p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:bottom-5 sm:right-5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200">Tactical Command Dock</span>
            <div className="flex items-center gap-1.5">
              {activeDevice.oilCut && (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                  IMMOBILIZED
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setCommandsModalTab('presets');
                  setCommandsModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 transition hover:bg-cyan-500/20"
              >
                Presets
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommandsModalTab('history');
                  setCommandsModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700/80 bg-[#171c23] px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
              >
                History
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommandsModalTab('send');
                  setCommandsModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700/80 bg-[#171c23] px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                <Terminal className="h-3 w-3" />
                All A–Z
              </button>
            </div>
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

          {lastReceivedEvent && lastReceivedEvent.deviceId === activeDevice.id && (
            <div className="mt-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200">
              <div className="flex items-center justify-between text-[10px] text-cyan-400">
                <span>LIVE DATA RECEIVED</span>
                <span className="font-mono-tabular">
                  {new Date(lastReceivedEvent.at).toLocaleTimeString()}
                </span>
              </div>
              <div className="mt-0.5 truncate font-mono-tabular">{lastReceivedEvent.message}</div>
            </div>
          )}
        </div>
      )}

      {commandsModalOpen && activeDevice && (
        <CobanCommandModal
          deviceId={activeDevice.id}
          deviceName={activeDevice.name}
          imei={activeDevice.imei}
          initialTab={commandsModalTab}
          onClose={() => setCommandsModalOpen(false)}
          onSend={(commandType, params) => triggerCommand(commandType, params)}
        />
      )}

      {/* Guarded Cut-Oil Confirmation Modal */}
      {confirmCutOilOpen && activeDevice && (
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
                  placeholder="Voge 300DS"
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Vehicle Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as VehicleType)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                  >
                    <option value="car">Car</option>
                    <option value="motorcycle">Motorcycle</option>
                    <option value="truck">Truck</option>
                    <option value="van">Van</option>
                    <option value="asset">Asset</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Plate Number</label>
                  <input
                    value={newPlate}
                    onChange={(e) => setNewPlate(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              {bindError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {bindError}
                </div>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setBindError(null);
                  setBindModalOpen(false);
                }}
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

      {/* Edit Vehicle Modal */}
      {editModalOpen && activeDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleUpdateDevice}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#12151c] p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white">Edit Vehicle</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Vehicle Name</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Vehicle Type</label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as VehicleType)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  >
                    <option value="car">Car</option>
                    <option value="motorcycle">Motorcycle</option>
                    <option value="truck">Truck</option>
                    <option value="van">Van</option>
                    <option value="asset">Asset</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Plate Number</label>
                  <input
                    value={editPlate}
                    onChange={(e) => setEditPlate(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Overspeed Alert (km/h)</label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={editOverspeed}
                    onChange={(e) => setEditOverspeed(e.target.value)}
                    placeholder="120"
                    className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Current Odometer (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={editOdometer}
                    onChange={(e) => setEditOdometer(e.target.value)}
                    placeholder="12450"
                    className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              {editError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {editError}
                </div>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Vehicle Confirmation Modal */}
      {deleteModalOpen && activeDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#12151c] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">Delete Vehicle</h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              Unbind and delete <strong>{activeDevice.name}</strong> (IMEI{' '}
              <code className="text-rose-300">{activeDevice.imei}</code>)? This removes the tracker
              from your account.
            </p>
            {deleteError && (
              <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {deleteError}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteDevice}
                className="cursor-pointer rounded-lg bg-[#f43f5e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e11d48]"
              >
                Delete Vehicle
              </button>
            </div>
          </div>
        </div>
      )}

      {fuelModalOpen && activeDevice && (
        <FuelModal device={activeDevice} onClose={() => setFuelModalOpen(false)} />
      )}

      {maintenanceModalOpen && activeDevice && (
        <MaintenanceModal
          device={activeDevice}
          onClose={() => setMaintenanceModalOpen(false)}
          onUpdated={(s) => setMaintenanceBadge({ overdue: s.overdueCount, dueSoon: s.dueSoonCount })}
        />
      )}
    </div>
  );
}
