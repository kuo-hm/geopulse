'use client';

import { create } from 'zustand';

export interface VehicleTelemetry {
  id: number;
  name: string;
  model: string;
  imei: string;
  online: boolean;
  speedKmh: number;
  accOn: boolean;
  batteryVolts: number;
  fuelPct: number;
  oilCut: boolean;
  armed: boolean;
  lat: number;
  lng: number;
  heading: number;
  trail: [number, number][];
}

export interface GeofenceZone {
  id: string;
  name: string;
  type: 'polygon' | 'circle';
  color: 'emerald' | 'cyan';
  coordinates?: [number, number][];
  center?: [number, number];
  radiusMeters?: number;
  alertOnExit: boolean;
}

export interface LiveAlertItem {
  id: string;
  title: string;
  severity: 'warning' | 'critical';
}

export interface PlaybackPoint {
  time: string;
  lng: number;
  lat: number;
  speedKmh: number;
  fuelPct: number;
  isStop?: boolean;
}

export interface TripLogRow {
  id: string;
  startTime: string;
  endTime: string;
  route: string;
  distanceKm: number;
  avgSpeed: number;
  maxSpeed: number;
  fuelUsedL: number;
  duration: string;
  status: 'Completed' | 'Idle Stop';
}

export const DEFAULT_LAT = 33.88355171967419;
export const DEFAULT_LNG = -6.9663264745754025;

const SHOWCASE_VEHICLES: VehicleTelemetry[] = [
  {
    id: 1,
    name: 'Toyota Hilux · GPS-311',
    model: 'Baanool GPS-311',
    imei: '864290041289311',
    online: true,
    speedKmh: 64,
    accOn: true,
    batteryVolts: 12.8,
    fuelPct: 74,
    oilCut: false,
    armed: false,
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
    heading: 38,
    trail: [
      [-6.9713, 33.8802],
      [-6.9681, 33.8824],
      [-6.9695, 33.8838],
      [-6.9676, 33.8852],
      [-6.9655, 33.8837],
      [-6.9668, 33.8826],
      [DEFAULT_LNG, DEFAULT_LAT],
      [-6.9627, 33.8865],
    ],
  },
  {
    id: 2,
    name: 'Ford Transit · UNIT-408',
    model: 'Coban GPS103',
    imei: '864290041289408',
    online: true,
    speedKmh: 68,
    accOn: true,
    batteryVolts: 13.4,
    fuelPct: 62,
    oilCut: false,
    armed: true,
    lat: 33.888,
    lng: -6.9599,
    heading: 112,
    trail: [
      [-6.9669, 33.884],
      [-6.9629, 33.886],
      [-6.9599, 33.888],
    ],
  },
  {
    id: 3,
    name: 'Isuzu NPR · LOG-204',
    model: 'Baanool GPS-311',
    imei: '864290041289204',
    online: false,
    speedKmh: 0,
    accOn: false,
    batteryVolts: 12.4,
    fuelPct: 48,
    oilCut: false,
    armed: true,
    lat: 33.877,
    lng: -6.9719,
    heading: 0,
    trail: [[-6.9719, 33.877]],
  },
];

export const SHOWCASE_PLAYBACK_POINTS: PlaybackPoint[] = [
  { time: '08:00', lng: -6.9764, lat: 33.8802, speedKmh: 8, fuelPct: 82 },
  { time: '09:00', lng: -6.9724, lat: 33.8835, speedKmh: 62, fuelPct: 79 },
  { time: '10:00', lng: -6.9694, lat: 33.8818, speedKmh: 84, fuelPct: 75 },
  { time: '11:00', lng: -6.9667, lat: 33.8855, speedKmh: 76, fuelPct: 70, isStop: true },
  { time: '12:00', lng: -6.9634, lat: 33.8888, speedKmh: 98, fuelPct: 62 },
  { time: '13:00', lng: -6.9607, lat: 33.8868, speedKmh: 58, fuelPct: 50, isStop: true },
  { time: '14:00', lng: -6.9631, lat: 33.8832, speedKmh: 74, fuelPct: 36 },
  { time: '15:00', lng: -6.9591, lat: 33.8812, speedKmh: 94, fuelPct: 26, isStop: true },
  { time: '16:00', lng: -6.9564, lat: 33.8838, speedKmh: 68, fuelPct: 19 },
  { time: '17:00', lng: -6.9551, lat: 33.8852, speedKmh: 42, fuelPct: 16 },
];

export const SHOWCASE_GEOFENCES: GeofenceZone[] = [
  {
    id: 'gf-warehouse',
    name: 'Warehouse Zone',
    type: 'polygon',
    color: 'emerald',
    coordinates: [
      [-6.9817, 33.8852],
      [-6.9761, 33.8884],
      [-6.9721, 33.8851],
      [-6.9771, 33.8808],
      [-6.9811, 33.8826],
    ],
    alertOnExit: true,
  },
  {
    id: 'gf-home',
    name: 'Home Perimeter',
    type: 'circle',
    color: 'cyan',
    center: [-6.9547, 33.8826],
    radiusMeters: 340,
    alertOnExit: true,
  },
];

export const SHOWCASE_WEEKLY_ANALYTICS = [
  { day: 'Mon', label: 'Mon, Nov 14', distance: 52.0, fuel: 16.4, speed: 108, idle: 48 },
  { day: 'Tue', label: 'Tue, Nov 15', distance: 84.5, fuel: 50.2, speed: 105, idle: 68 },
  { day: 'Wed', label: 'Wed, Nov 16', distance: 248.4, fuel: 19.2, speed: 80, idle: 122 },
  { day: 'Thu', label: 'Thu, Nov 17', distance: 108.2, fuel: 81.4, speed: 120, idle: 72 },
  { day: 'Fri', label: 'Fri, Nov 18', distance: 54.0, fuel: 32.1, speed: 148, idle: 102 },
  { day: 'Sat', label: 'Sat, Nov 19', distance: 92.1, fuel: 74.0, speed: 82, idle: 132 },
  { day: 'Sun', label: 'Sun, Nov 20', distance: 38.0, fuel: 31.0, speed: 80, idle: 108 },
];

export const SHOWCASE_TRIP_LOGS: TripLogRow[] = [
  {
    id: 't1',
    startTime: '07:15 AM',
    endTime: '08:43 AM',
    route: 'Depot North → Port Terminal B',
    distanceKm: 84.2,
    avgSpeed: 62,
    maxSpeed: 104,
    fuelUsedL: 6.4,
    duration: '1h 28m',
    status: 'Completed',
  },
  {
    id: 't2',
    startTime: '09:10 AM',
    endTime: '09:42 AM',
    route: 'Port Terminal B (Dock 4)',
    distanceKm: 0.0,
    avgSpeed: 0,
    maxSpeed: 0,
    fuelUsedL: 0.8,
    duration: '32m',
    status: 'Idle Stop',
  },
  {
    id: 't3',
    startTime: '09:45 AM',
    endTime: '11:52 AM',
    route: 'Port Terminal B → Logistics Hub East',
    distanceKm: 142.6,
    avgSpeed: 71,
    maxSpeed: 118,
    fuelUsedL: 11.1,
    duration: '2h 07m',
    status: 'Completed',
  },
  {
    id: 't4',
    startTime: '01:15 PM',
    endTime: '02:38 PM',
    route: 'Logistics Hub East → Central Yard',
    distanceKm: 68.5,
    avgSpeed: 54,
    maxSpeed: 88,
    fuelUsedL: 5.3,
    duration: '1h 23m',
    status: 'Completed',
  },
];

interface TelemetryState {
  accessToken: string | null;
  refreshToken: string | null;
  userEmail: string | null;
  socketConnected: boolean;
  devices: VehicleTelemetry[];
  activeDeviceId: number;
  alerts: LiveAlertItem[];
  geofences: GeofenceZone[];
  setAuth: (accessToken: string, refreshToken: string, email: string) => void;
  clearAuth: () => void;
  setSocketConnected: (connected: boolean) => void;
  setActiveDeviceId: (id: number) => void;
  addOrUpdateDevice: (device: VehicleTelemetry) => void;
  applyLivePosition: (payload: {
    deviceId: number;
    lat: number;
    lng: number;
    speedKmh: number;
    course?: number;
    accOn?: boolean;
    batteryMv?: number;
    fuelLevelPct?: number;
  }) => void;
  setDeviceOnline: (deviceId: number, online: boolean) => void;
  setDeviceCommandState: (
    deviceId: number,
    patch: Partial<Pick<VehicleTelemetry, 'oilCut' | 'armed'>>,
  ) => void;
  pushAlert: (alert: LiveAlertItem) => void;
  dismissAlert: (id: string) => void;
  addGeofence: (gf: GeofenceZone) => void;
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  accessToken:
    typeof window !== 'undefined' ? localStorage.getItem('geopulse_access_token') : null,
  refreshToken:
    typeof window !== 'undefined' ? localStorage.getItem('geopulse_refresh_token') : null,
  userEmail:
    typeof window !== 'undefined' ? localStorage.getItem('geopulse_user_email') : null,
  socketConnected: true,
  devices: SHOWCASE_VEHICLES,
  activeDeviceId: 1,
  alerts: [{ id: 'alert-1', title: 'Overspeed Alert · 118 km/h', severity: 'critical' }],
  geofences: SHOWCASE_GEOFENCES,

  setAuth: (accessToken, refreshToken, email) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('geopulse_access_token', accessToken);
      localStorage.setItem('geopulse_refresh_token', refreshToken);
      localStorage.setItem('geopulse_user_email', email);
    }
    set({ accessToken, refreshToken, userEmail: email });
  },

  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('geopulse_access_token');
      localStorage.removeItem('geopulse_refresh_token');
      localStorage.removeItem('geopulse_user_email');
    }
    set({ accessToken: null, refreshToken: null, userEmail: null });
  },

  setSocketConnected: (socketConnected) => set({ socketConnected }),

  setActiveDeviceId: (activeDeviceId) => set({ activeDeviceId }),

  addOrUpdateDevice: (device) =>
    set((state) => {
      const exists = state.devices.some((d) => d.id === device.id);
      return {
        devices: exists
          ? state.devices.map((d) => (d.id === device.id ? device : d))
          : [device, ...state.devices],
      };
    }),

  applyLivePosition: (payload) =>
    set((state) => ({
      devices: state.devices.map((d) =>
        d.id === payload.deviceId
          ? {
              ...d,
              online: true,
              lat: payload.lat,
              lng: payload.lng,
              speedKmh: Math.round(payload.speedKmh),
              heading: payload.course ?? d.heading,
              accOn: payload.accOn ?? d.accOn,
              batteryVolts: payload.batteryMv
                ? Number((payload.batteryMv / 1000).toFixed(1))
                : d.batteryVolts,
              fuelPct:
                payload.fuelLevelPct !== undefined
                  ? Math.round(payload.fuelLevelPct)
                  : d.fuelPct,
              trail: [...d.trail.slice(-40), [payload.lng, payload.lat]],
            }
          : d,
      ),
    })),

  setDeviceOnline: (deviceId, online) =>
    set((state) => ({
      devices: state.devices.map((d) => (d.id === deviceId ? { ...d, online } : d)),
    })),

  setDeviceCommandState: (deviceId, patch) =>
    set((state) => ({
      devices: state.devices.map((d) => (d.id === deviceId ? { ...d, ...patch } : d)),
    })),

  pushAlert: (alert) =>
    set((state) => ({
      alerts: [alert, ...state.alerts.filter((a) => a.id !== alert.id)],
    })),

  dismissAlert: (id) =>
    set((state) => ({
      alerts: state.alerts.filter((a) => a.id !== id),
    })),

  addGeofence: (gf) =>
    set((state) => ({
      geofences: [...state.geofences, gf],
    })),
}));
