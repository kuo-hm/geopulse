'use client';

import { create } from 'zustand';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  mapApiDeviceToVehicle,
} from '@/lib/api/mappers';
import type {
  ApiDevice,
  LiveAlertItem,
  LowFuelAlertState,
  MapLayerMode,
  MarkerStyleMode,
  VehicleTelemetry,
} from '@/lib/api/types';

export const STORAGE_KEYS = {
  accessToken: 'geopulse_access_token',
  refreshToken: 'geopulse_refresh_token',
  userEmail: 'geopulse_user_email',
  markerStyle: 'geopulse_marker_style',
  mapLayer: 'geopulse_map_layer',
} as const;

export { DEFAULT_LATITUDE as DEFAULT_LAT, DEFAULT_LONGITUDE as DEFAULT_LNG };

export interface LivePositionUpdate {
  deviceId: number;
  lat: number;
  lng: number;
  speedKmh: number;
  course?: number;
  accOn?: boolean;
  batteryPct?: number;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  fuelRemainingL?: number | null;
  fuelTankCapacityL?: number | null;
  fuelLevelPct?: number;
  lowFuelAlertState?: LowFuelAlertState | null;
  odometerKm?: number | null;
}

export type DeviceSettingsPatch = Partial<
  Pick<
    VehicleTelemetry,
    | 'activePreset'
    | 'reportIntervalS'
    | 'sleepMode'
    | 'angleUploadDeg'
    | 'shockSensitivity'
    | 'moveRadiusM'
    | 'overspeedKmh'
    | 'distanceTrackingM'
    | 'lowVoltageAlarmV'
    | 'timezoneOffset'
    | 'externalVoltageV'
    | 'externalPowerConnected'
    | 'lastStatusRaw'
    | 'lastStatusAt'
    | 'settingsSyncedAt'
    | 'fuelProfile'
    | 'riderCargoKg'
    | 'fuelRemainingL'
    | 'fuelTankCapacityL'
    | 'fuelLPer100Km'
    | 'fuelPricePerLiter'
    | 'fuelPct'
    | 'lowFuelThresholdPct'
    | 'lowFuelAlertState'
    | 'odometerKm'
  >
>;

interface TelemetryState {
  hydrated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  userEmail: string | null;
  socketConnected: boolean;
  devices: VehicleTelemetry[];
  activeDeviceId: number;
  alerts: LiveAlertItem[];
  lastReceivedEvent: { deviceId: number; message: string; at: string } | null;
  markerStyle: MarkerStyleMode;
  mapLayer: MapLayerMode;
  hydrateFromStorage: () => void;
  setAuth: (accessToken: string, refreshToken: string, email: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  clearAuth: () => void;
  setSocketConnected: (connected: boolean) => void;
  setActiveDeviceId: (deviceId: number) => void;
  syncDevicesFromApi: (apiDevices: ApiDevice[]) => void;
  addOrUpdateDevice: (device: VehicleTelemetry) => void;
  removeDevice: (deviceId: number) => void;
  applyLivePosition: (payload: LivePositionUpdate) => void;
  setDeviceOnline: (deviceId: number, online: boolean) => void;
  setDeviceCommandState: (
    deviceId: number,
    patch: Partial<Pick<VehicleTelemetry, 'oilCut' | 'armed'>>,
  ) => void;
  applyDeviceSettings: (deviceId: number, patch: DeviceSettingsPatch) => void;
  recordDeviceDataEvent: (
    deviceId: number,
    label: string,
    message: string,
    receivedAt?: string,
  ) => void;
  setAlerts: (alerts: LiveAlertItem[]) => void;
  pushAlert: (alert: LiveAlertItem) => void;
  dismissAlert: (alertId: string) => void;
  setMarkerStyle: (markerStyle: MarkerStyleMode) => void;
  setMapLayer: (mapLayer: MapLayerMode) => void;
}

const VALID_MARKER_STYLES: ReadonlySet<string> = new Set([
  'auto-3d',
  'motorcycle',
  'car',
  'truck',
  'arrow',
]);
const VALID_MAP_LAYERS: ReadonlySet<string> = new Set([
  'dark',
  'satellite',
  'hybrid',
]);

export const useTelemetryStore = create<TelemetryState>((set) => ({
  hydrated: false,
  accessToken: null,
  refreshToken: null,
  userEmail: null,
  socketConnected: false,
  devices: [],
  activeDeviceId: 0,
  alerts: [],
  lastReceivedEvent: null,
  markerStyle: 'auto-3d',
  mapLayer: 'dark',

  hydrateFromStorage: () => {
    if (typeof window === 'undefined') return;
    const savedMarker = localStorage.getItem(STORAGE_KEYS.markerStyle);
    const savedLayer = localStorage.getItem(STORAGE_KEYS.mapLayer);
    set({
      hydrated: true,
      accessToken: localStorage.getItem(STORAGE_KEYS.accessToken),
      refreshToken: localStorage.getItem(STORAGE_KEYS.refreshToken),
      userEmail: localStorage.getItem(STORAGE_KEYS.userEmail),
      markerStyle:
        savedMarker && VALID_MARKER_STYLES.has(savedMarker)
          ? (savedMarker as MarkerStyleMode)
          : 'auto-3d',
      mapLayer:
        savedLayer && VALID_MAP_LAYERS.has(savedLayer)
          ? (savedLayer as MapLayerMode)
          : 'dark',
    });
  },

  setAuth: (accessToken, refreshToken, email) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
      localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
      localStorage.setItem(STORAGE_KEYS.userEmail, email);
    }
    set({ accessToken, refreshToken, userEmail: email, hydrated: true });
  },

  setTokens: (accessToken, refreshToken) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
      localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
    }
    set({ accessToken, refreshToken });
  },

  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.accessToken);
      localStorage.removeItem(STORAGE_KEYS.refreshToken);
      localStorage.removeItem(STORAGE_KEYS.userEmail);
    }
    set({
      accessToken: null,
      refreshToken: null,
      userEmail: null,
      socketConnected: false,
      devices: [],
      activeDeviceId: 0,
      alerts: [],
      lastReceivedEvent: null,
    });
  },

  setSocketConnected: (socketConnected) => set({ socketConnected }),

  setActiveDeviceId: (activeDeviceId) => set({ activeDeviceId }),

  syncDevicesFromApi: (apiDevices) =>
    set((state) => {
      const previousById = new Map(
        state.devices.map((existing) => [existing.id, existing]),
      );
      const mappedDevices = apiDevices.map((apiDevice) =>
        mapApiDeviceToVehicle(apiDevice, previousById.get(apiDevice.id)),
      );
      const hasCurrentActive = mappedDevices.some(
        (vehicle) => vehicle.id === state.activeDeviceId,
      );
      return {
        devices: mappedDevices,
        activeDeviceId: hasCurrentActive
          ? state.activeDeviceId
          : (mappedDevices[0]?.id ?? 0),
      };
    }),

  addOrUpdateDevice: (device) =>
    set((state) => {
      const exists = state.devices.some((existing) => existing.id === device.id);
      return {
        devices: exists
          ? state.devices.map((existing) =>
              existing.id === device.id ? device : existing,
            )
          : [device, ...state.devices],
      };
    }),

  removeDevice: (deviceId) =>
    set((state) => {
      const remainingDevices = state.devices.filter(
        (existing) => existing.id !== deviceId,
      );
      const nextActiveId =
        state.activeDeviceId === deviceId
          ? (remainingDevices[0]?.id ?? 0)
          : state.activeDeviceId;
      return { devices: remainingDevices, activeDeviceId: nextActiveId };
    }),

  applyLivePosition: (payload) =>
    set((state) => {
      const nowIso = new Date().toISOString();
      return {
        devices: state.devices.map((vehicle) => {
          if (vehicle.id !== payload.deviceId) return vehicle;
          const lastPoint = vehicle.trail[vehicle.trail.length - 1];
          const isDuplicateCoord =
            lastPoint !== undefined &&
            lastPoint[0] === payload.lng &&
            lastPoint[1] === payload.lat;
          const nextTrail: [number, number][] = isDuplicateCoord
            ? vehicle.trail
            : [...vehicle.trail.slice(-40), [payload.lng, payload.lat]];

          return {
            ...vehicle,
            online: true,
            lat: payload.lat,
            lng: payload.lng,
            speedKmh: Math.round(payload.speedKmh),
            heading: payload.course ?? vehicle.heading,
            accOn: payload.accOn ?? vehicle.accOn,
            batteryPct: payload.batteryPct ?? vehicle.batteryPct,
            externalVoltageV:
              payload.externalVoltageV !== undefined
                ? payload.externalVoltageV
                : vehicle.externalVoltageV,
            externalPowerConnected:
              payload.externalPowerConnected !== undefined
                ? payload.externalPowerConnected
                : vehicle.externalPowerConnected,
            fuelRemainingL:
              payload.fuelRemainingL !== undefined
                ? payload.fuelRemainingL
                : vehicle.fuelRemainingL,
            fuelTankCapacityL:
              payload.fuelTankCapacityL !== undefined
                ? payload.fuelTankCapacityL
                : vehicle.fuelTankCapacityL,
            lowFuelAlertState:
              payload.lowFuelAlertState !== undefined
                ? payload.lowFuelAlertState
                : vehicle.lowFuelAlertState,
            odometerKm:
              payload.odometerKm !== undefined
                ? payload.odometerKm
                : vehicle.odometerKm,
            fuelPct:
              payload.fuelLevelPct !== undefined
                ? Math.round(payload.fuelLevelPct)
                : vehicle.fuelPct,
            trail: nextTrail,
            lastDataAt: nowIso,
            lastDataLabel: `GPS ${Math.round(payload.speedKmh)} km/h`,
          };
        }),
        lastReceivedEvent: {
          deviceId: payload.deviceId,
          message: `GPS received (${payload.lat.toFixed(5)}, ${payload.lng.toFixed(5)})`,
          at: nowIso,
        },
      };
    }),

  recordDeviceDataEvent: (deviceId, label, message, receivedAt) => {
    const timestamp = receivedAt ?? new Date().toISOString();
    set((state) => ({
      devices: state.devices.map((vehicle) =>
        vehicle.id === deviceId
          ? {
              ...vehicle,
              online: true,
              lastDataAt: timestamp,
              lastDataLabel: label,
            }
          : vehicle,
      ),
      lastReceivedEvent: { deviceId, message, at: timestamp },
    }));
  },

  setDeviceOnline: (deviceId, online) =>
    set((state) => ({
      devices: state.devices.map((vehicle) =>
        vehicle.id === deviceId ? { ...vehicle, online } : vehicle,
      ),
    })),

  setDeviceCommandState: (deviceId, patch) =>
    set((state) => ({
      devices: state.devices.map((vehicle) =>
        vehicle.id === deviceId ? { ...vehicle, ...patch } : vehicle,
      ),
    })),

  applyDeviceSettings: (deviceId, patch) =>
    set((state) => ({
      devices: state.devices.map((vehicle) =>
        vehicle.id === deviceId ? { ...vehicle, ...patch } : vehicle,
      ),
    })),

  setAlerts: (alerts) => set({ alerts }),

  pushAlert: (alert) =>
    set((state) => ({
      alerts: [
        alert,
        ...state.alerts.filter((existing) => existing.id !== alert.id),
      ],
    })),

  dismissAlert: (alertId) =>
    set((state) => ({
      alerts: state.alerts.filter((existing) => existing.id !== alertId),
    })),

  setMarkerStyle: (markerStyle) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.markerStyle, markerStyle);
    }
    set({ markerStyle });
  },

  setMapLayer: (mapLayer) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.mapLayer, mapLayer);
    }
    set({ mapLayer });
  },
}));
