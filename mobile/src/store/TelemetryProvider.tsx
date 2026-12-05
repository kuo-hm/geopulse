import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  api,
  type ActivePresetValue,
  type ApiAlert,
  type ApiDevice,
  type ApiGeofence,
  type FuelProfileKey,
} from '../lib/api';
import {
  clearSessionTokens,
  getAccessToken,
  getBiometricCommandGuard,
  getBiometricLoginEnabled,
  getRefreshToken,
  getStoredActiveDeviceId,
  getStoredUser,
  saveSessionTokens,
  saveStoredUser,
  setBiometricCommandGuard,
  setBiometricLoginEnabled,
  setStoredActiveDeviceId,
  type StoredUser,
} from '../lib/auth-storage';
import { registerExpoPushToken, unregisterExpoPushToken } from '../lib/push';
import {
  connectTelemetrySocket,
  disconnectTelemetrySocket,
  isTelemetrySocketConnected,
  subscribeSocketDevice,
} from '../lib/socket';
import { syncAllWidgets } from '../widgets/widget-sync';

export interface VehicleTelemetry {
  id: number;
  imei: string;
  name: string;
  plateNumber?: string | null;
  vehicleType: ApiDevice['vehicleType'];
  online: boolean;
  motionState?: ApiDevice['motionState'];
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  batteryPct: number;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  fuelPct: number;
  accOn: boolean;
  immobilized: boolean;
  armed: boolean;
  overspeedKmh?: number | null;
  moveRadiusM?: number | null;
  sleepMode?: 'off' | 'time' | 'shock' | 'acc' | null;
  shockSensitivity?: number | null;
  reportIntervalS?: number | null;
  activePreset?: ActivePresetValue | null;
  angleUploadDeg?: number | null;
  distanceTrackingM?: number | null;
  lowVoltageAlarmV?: number | null;
  timezoneOffset?: string | null;
  lastStatusRaw?: string | null;
  lastStatusAt?: string | null;
  settingsSyncedAt?: string | null;
  fuelLPer100Km?: number | null;
  fuelPricePerLiter?: number | null;
  fuelTankCapacityL?: number | null;
  fuelProfile?: FuelProfileKey | null;
  riderCargoKg?: number | null;
  fuelRemainingL?: number | null;
  lowFuelThresholdPct?: number | null;
  lowFuelAlertState?: 'ok' | 'low' | 'critical' | null;
  odometerKm?: number | null;
  lastSeenAt?: string | null;
  trail: { latitude: number; longitude: number }[];
}

function mapApiDevice(d: ApiDevice): VehicleTelemetry {
  const lat = d.lastLat ?? 33.88355;
  const lng = d.lastLon ?? -6.96633;
  return {
    id: d.id,
    imei: d.imei,
    name: d.name,
    plateNumber: d.plateNumber,
    vehicleType: d.vehicleType,
    online: d.status === 'online',
    motionState: d.motionState,
    lat,
    lng,
    speedKmh: Math.round(d.lastSpeedKmh ?? 0),
    heading: d.lastCourse ?? 0,
    batteryPct: d.batteryPct ?? 100,
    externalVoltageV: d.externalVoltageV ?? null,
    externalPowerConnected: d.externalPowerConnected ?? null,
    fuelPct: d.fuelPct ?? 0,
    accOn: Boolean(d.accOn),
    immobilized: Boolean(d.immobilized),
    armed: Boolean(d.armed),
    overspeedKmh: d.overspeedKmh,
    moveRadiusM: d.moveRadiusM ?? 200,
    sleepMode: d.sleepMode ?? 'shock',
    shockSensitivity: d.shockSensitivity ?? 2,
    reportIntervalS: d.reportIntervalS ?? 30,
    activePreset: d.activePreset ?? 'balanced',
    angleUploadDeg: d.angleUploadDeg ?? 30,
    distanceTrackingM: d.distanceTrackingM ?? null,
    lowVoltageAlarmV: d.lowVoltageAlarmV ?? 11.8,
    timezoneOffset: d.timezoneOffset ?? '+0',
    lastStatusRaw: d.lastStatusRaw ?? null,
    lastStatusAt: d.lastStatusAt ?? null,
    settingsSyncedAt: d.settingsSyncedAt ?? null,
    fuelLPer100Km: d.fuelLPer100Km ?? 4.2,
    fuelPricePerLiter: d.fuelPricePerLiter ?? 1.5,
    fuelTankCapacityL: d.fuelTankCapacityL ?? 15.0,
    fuelProfile: d.fuelProfile ?? 'voge_cu525',
    riderCargoKg: d.riderCargoKg ?? 145,
    fuelRemainingL: d.fuelRemainingL ?? null,
    lowFuelThresholdPct: d.lowFuelThresholdPct ?? 20,
    lowFuelAlertState: d.lowFuelAlertState ?? 'ok',
    odometerKm: d.odometerKm ?? 0,
    lastSeenAt: d.lastSeenAt,
    trail: d.lastLat != null && d.lastLon != null ? [{ latitude: lat, longitude: lng }] : [],
  };
}

interface TelemetryContextValue {
  hydrated: boolean;
  authenticated: boolean;
  biometricLocked: boolean;
  biometricLoginEnabled: boolean;
  biometricCmdGuard: boolean;
  user: StoredUser | null;
  socketConnected: boolean;
  devices: VehicleTelemetry[];
  activeDeviceId: number;
  activeDevice: VehicleTelemetry | null;
  geofences: ApiGeofence[];
  alerts: ApiAlert[];
  lastEventText: string | null;
  refreshing: boolean;
  completeAuth: (accessToken: string, refreshToken: string, user: StoredUser) => Promise<void>;
  unlockWithBiometricsSuccess: () => Promise<boolean>;
  signOut: () => Promise<void>;
  toggleBiometricLogin: (enabled: boolean) => Promise<void>;
  toggleBiometricCmdGuard: (enabled: boolean) => Promise<void>;
  setActiveDeviceId: (id: number) => void;
  refreshAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
  ackAlert: (alertId: number) => Promise<void>;
  ackAllAlerts: () => Promise<void>;
  setDeviceCommandPatch: (
    deviceId: number,
    patch: Partial<Pick<VehicleTelemetry, 'armed' | 'immobilized'>>,
  ) => void;
  applyDeviceSettingsPatch: (
    deviceId: number,
    patch: Partial<VehicleTelemetry>,
  ) => void;
}

const TelemetryContext = createContext<TelemetryContextValue | null>(null);

export function TelemetryProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [biometricLoginEnabled, setBioEnabledState] = useState(false);
  const [biometricCmdGuard, setBioCmdGuardState] = useState(true);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [devices, setDevices] = useState<VehicleTelemetry[]>([]);
  const [activeDeviceId, setActiveDeviceIdState] = useState(0);
  const [geofences, setGeofences] = useState<ApiGeofence[]>([]);
  const [alerts, setAlerts] = useState<ApiAlert[]>([]);
  const [lastEventText, setLastEventText] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const backgroundAtRef = useRef<number | null>(null);
  const activeDeviceIdRef = useRef(0);
  activeDeviceIdRef.current = activeDeviceId;
  const alertsRef = useRef<ApiAlert[]>([]);
  alertsRef.current = alerts;

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [devList, gfList, alertRes] = await Promise.all([
        api.listDevices(),
        api.listGeofences(),
        api.listAlerts(false, 50),
      ]);
      const mapped = devList.map(mapApiDevice);
      setDevices((prev) =>
        mapped.map((next) => {
          const existing = prev.find((p) => p.id === next.id);
          return existing && existing.trail.length > 1
            ? { ...next, trail: existing.trail }
            : next;
        }),
      );
      setGeofences(gfList);
      setAlerts(alertRes.items);

      let targetId = activeDeviceIdRef.current;
      if (!mapped.some((d) => d.id === targetId)) {
        const storedId = await getStoredActiveDeviceId();
        targetId =
          storedId && mapped.some((d) => d.id === storedId)
            ? storedId
            : (mapped[0]?.id ?? 0);
        setActiveDeviceIdState(targetId);
      }

      await syncAllWidgets(mapped, targetId, alertRes.items);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.getMe();
      setUser(me);
      await saveStoredUser(me);
    } catch {
      // ignore
    }
  }, []);

  const connectRealtime = useCallback(
    async (token: string, targetDeviceId: number) => {
      await connectTelemetrySocket(token, targetDeviceId, {
        onConnectChange: setSocketConnected,
        onPosition: (payload) => {
          const lng = payload.lon ?? payload.lng ?? 0;
          setDevices((prev) => {
            const next = prev.map((d) => {
              if (d.id !== payload.deviceId) return d;
              return {
                ...d,
                online: true,
                lat: payload.lat,
                lng,
                speedKmh: Math.round(payload.speedKmh),
                heading: payload.course ?? d.heading,
                accOn: payload.accOn ?? d.accOn,
                batteryPct: payload.batteryPct ?? d.batteryPct,
                externalVoltageV:
                  payload.externalVoltageV !== undefined
                    ? payload.externalVoltageV
                    : d.externalVoltageV,
                externalPowerConnected:
                  payload.externalPowerConnected !== undefined
                    ? payload.externalPowerConnected
                    : d.externalPowerConnected,
                fuelRemainingL:
                  payload.fuelRemainingL !== undefined
                    ? payload.fuelRemainingL
                    : d.fuelRemainingL,
                fuelTankCapacityL:
                  payload.fuelTankCapacityL !== undefined
                    ? payload.fuelTankCapacityL
                    : d.fuelTankCapacityL,
                lowFuelAlertState:
                  payload.lowFuelAlertState !== undefined
                    ? payload.lowFuelAlertState
                    : d.lowFuelAlertState,
                odometerKm:
                  payload.odometerKm !== undefined ? payload.odometerKm : d.odometerKm,
                fuelPct:
                  payload.fuelPct != null
                    ? Math.round(payload.fuelPct)
                    : payload.fuelLevelPct != null
                      ? Math.round(payload.fuelLevelPct)
                      : d.fuelPct,
                lastSeenAt: new Date().toISOString(),
                trail: [
                  ...d.trail.slice(-40),
                  { latitude: payload.lat, longitude: lng },
                ],
              };
            });
            void syncAllWidgets(next, activeDeviceIdRef.current, alertsRef.current);
            return next;
          });
          setLastEventText(
            `GPS ${Math.round(payload.speedKmh)} km/h (${payload.lat.toFixed(4)}, ${lng.toFixed(4)})`,
          );
        },
        onDeviceStatus: (payload) => {
          const isOnline = payload.status
            ? payload.status === 'online'
            : Boolean(payload.online);
          setDevices((prev) =>
            prev.map((d) => (d.id === payload.deviceId ? { ...d, online: isOnline } : d)),
          );
        },
        onDeviceData: (payload) => {
          setLastEventText(`${payload.frameType.toUpperCase()} frame received`);
        },
        onDeviceSettings: (payload) => {
          const { deviceId, fuelPct, ...patch } = payload;
          setDevices((prev) => {
            const next = prev.map((d) =>
              d.id === deviceId
                ? { ...d, ...patch, ...(fuelPct != null ? { fuelPct: Math.round(fuelPct) } : {}) }
                : d,
            );
            void syncAllWidgets(next, activeDeviceIdRef.current, alertsRef.current);
            return next;
          });
        },
        onCommandResult: (payload) => {
          setLastEventText(
            payload.responsePayload
              ? `CMD #${payload.commandId}: ${payload.responsePayload}`
              : `CMD #${payload.commandId} ${payload.status}`,
          );
        },
        onAlert: (payload) => {
          const nextAlert: ApiAlert = {
            id: payload.id,
            deviceId: payload.deviceId,
            type: payload.type,
            severity: payload.severity ?? 'critical',
            message: payload.message,
            createdAt: payload.createdAt ?? new Date().toISOString(),
          };
          setAlerts((prev) => [nextAlert, ...prev.filter((a) => a.id !== nextAlert.id)]);
          setLastEventText(`ALERT: ${payload.message}`);
        },
      });
    },
    [],
  );

  // Hydrate auth & biometric preferences on startup
  useEffect(() => {
    (async () => {
      try {
        const [token, refresh, storedUser, bioEnabled, bioGuard] = await Promise.all([
          getAccessToken(),
          getRefreshToken(),
          getStoredUser(),
          getBiometricLoginEnabled(),
          getBiometricCommandGuard(),
        ]);
        setBioEnabledState(bioEnabled);
        setBioCmdGuardState(bioGuard);
        setUser(storedUser);

        if (token || refresh) {
          setAuthenticated(true);
          if (bioEnabled) {
            setBiometricLocked(true);
          } else {
            await refreshAll().catch(() => undefined);
            const currentToken = (await getAccessToken()) ?? (await api.refreshSessionToken());
            if (currentToken) {
              void connectRealtime(currentToken, activeDeviceIdRef.current);
            }
            void registerExpoPushToken().catch(() => undefined);
          }
        }
      } finally {
        setHydrated(true);
      }
    })();
  }, [connectRealtime, refreshAll]);

  // Re-lock with biometrics if backgrounded > 60 seconds
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        backgroundAtRef.current = Date.now();
      } else if (state === 'active' && authenticated) {
        const elapsed = backgroundAtRef.current ? Date.now() - backgroundAtRef.current : 0;
        backgroundAtRef.current = null;
        if (biometricLoginEnabled && elapsed > 60_000) {
          setBiometricLocked(true);
        } else if (!biometricLocked) {
          void refreshAll().catch(() => undefined);
          if (!isTelemetrySocketConnected()) {
            void getAccessToken()
              .then(async (tok) => tok ?? (await api.refreshSessionToken()))
              .then((tok) => {
                if (tok && !isTelemetrySocketConnected()) {
                  return connectRealtime(tok, activeDeviceIdRef.current);
                }
                return undefined;
              })
              .catch(() => undefined);
          }
        }
      }
    });
    return () => sub.remove();
  }, [authenticated, biometricLocked, biometricLoginEnabled, refreshAll]);

  const completeAuth = useCallback(
    async (accessToken: string, refreshToken: string, nextUser: StoredUser) => {
      await saveSessionTokens(accessToken, refreshToken, nextUser);
      setUser(nextUser);
      setAuthenticated(true);
      setBiometricLocked(false);
      await refreshAll();
      await connectRealtime(accessToken, activeDeviceIdRef.current);
      void registerExpoPushToken().catch(() => undefined);
    },
    [connectRealtime, refreshAll],
  );

  const unlockWithBiometricsSuccess = useCallback(async (): Promise<boolean> => {
    try {
      const refresh = await getRefreshToken();
      if (refresh) {
        const refreshed = await api.refresh(refresh);
        await saveSessionTokens(refreshed.accessToken, refreshed.refreshToken, refreshed.user);
        setUser(refreshed.user);
      }
      setBiometricLocked(false);
      void refreshAll().catch(() => undefined);
      const token = await getAccessToken();
      if (token) {
        void connectRealtime(token, activeDeviceIdRef.current).catch(() => undefined);
      }
      void registerExpoPushToken().catch(() => undefined);
      return true;
    } catch {
      return false;
    }
  }, [connectRealtime, refreshAll]);

  const signOut = useCallback(async () => {
    try {
      await unregisterExpoPushToken().catch(() => undefined);
      const refresh = await getRefreshToken();
      if (refresh) {
        await api.logout(refresh).catch(() => undefined);
      }
    } finally {
      disconnectTelemetrySocket();
      await clearSessionTokens();
      setAuthenticated(false);
      setBiometricLocked(false);
      setUser(null);
      setDevices([]);
      setGeofences([]);
      setAlerts([]);
      setSocketConnected(false);
    }
  }, []);

  const toggleBiometricLogin = useCallback(async (enabled: boolean) => {
    await setBiometricLoginEnabled(enabled);
    setBioEnabledState(enabled);
  }, []);

  const toggleBiometricCmdGuard = useCallback(async (enabled: boolean) => {
    await setBiometricCommandGuard(enabled);
    setBioCmdGuardState(enabled);
  }, []);

  const setActiveDeviceId = useCallback(
    (id: number) => {
      setActiveDeviceIdState(id);
      void setStoredActiveDeviceId(id);
      subscribeSocketDevice(id);
      void syncAllWidgets(devices, id, alerts);
    },
    [alerts, devices],
  );

  const ackAlert = useCallback(
    async (alertId: number) => {
      await api.ackAlert(alertId);
      setAlerts((prev) => {
        const next = prev.map((a) =>
          a.id === alertId ? { ...a, acknowledgedAt: new Date().toISOString() } : a,
        );
        void syncAllWidgets(devices, activeDeviceIdRef.current, next);
        return next;
      });
    },
    [devices],
  );

  const ackAllAlerts = useCallback(async () => {
    await api.ackAllAlerts();
    setAlerts((prev) => {
      const now = new Date().toISOString();
      const next = prev.map((a) => ({ ...a, acknowledgedAt: a.acknowledgedAt ?? now }));
      void syncAllWidgets(devices, activeDeviceIdRef.current, next);
      return next;
    });
  }, [devices]);

  const setDeviceCommandPatch = useCallback(
    (
      deviceId: number,
      patch: Partial<Pick<VehicleTelemetry, 'armed' | 'immobilized'>>,
    ) => {
      setDevices((prev) => {
        const next = prev.map((d) => (d.id === deviceId ? { ...d, ...patch } : d));
        void syncAllWidgets(next, activeDeviceIdRef.current, alerts);
        return next;
      });
    },
    [alerts],
  );

  const applyDeviceSettingsPatch = useCallback(
    (deviceId: number, patch: Partial<VehicleTelemetry>) => {
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...patch } : d)));
    },
    [],
  );

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0] ?? null,
    [activeDeviceId, devices],
  );

  const value = useMemo<TelemetryContextValue>(
    () => ({
      hydrated,
      authenticated,
      biometricLocked,
      biometricLoginEnabled,
      biometricCmdGuard,
      user,
      socketConnected,
      devices,
      activeDeviceId,
      activeDevice,
      geofences,
      alerts,
      lastEventText,
      refreshing,
      completeAuth,
      unlockWithBiometricsSuccess,
      signOut,
      toggleBiometricLogin,
      toggleBiometricCmdGuard,
      setActiveDeviceId,
      refreshAll,
      refreshUser,
      ackAlert,
      ackAllAlerts,
      setDeviceCommandPatch,
      applyDeviceSettingsPatch,
    }),
    [
      hydrated,
      authenticated,
      biometricLocked,
      biometricLoginEnabled,
      biometricCmdGuard,
      user,
      socketConnected,
      devices,
      activeDeviceId,
      activeDevice,
      geofences,
      alerts,
      lastEventText,
      refreshing,
      completeAuth,
      unlockWithBiometricsSuccess,
      signOut,
      toggleBiometricLogin,
      toggleBiometricCmdGuard,
      setActiveDeviceId,
      refreshAll,
      refreshUser,
      ackAlert,
      ackAllAlerts,
      setDeviceCommandPatch,
      applyDeviceSettingsPatch,
    ],
  );

  return <TelemetryContext.Provider value={value}>{children}</TelemetryContext.Provider>;
}

export function useTelemetry(): TelemetryContextValue {
  const ctx = useContext(TelemetryContext);
  if (!ctx) throw new Error('useTelemetry must be used inside TelemetryProvider');
  return ctx;
}
