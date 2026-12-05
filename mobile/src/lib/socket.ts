import { io, type Socket } from 'socket.io-client';
import { api, resolveWsBaseUrl } from './api';
import { getAccessToken } from './auth-storage';

export interface SocketPositionPayload {
  deviceId: number;
  lat: number;
  lon?: number;
  lng?: number;
  speedKmh: number;
  course?: number;
  accOn?: boolean;
  batteryPct?: number;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  batteryMv?: number;
  fuelRemainingL?: number | null;
  fuelTankCapacityL?: number | null;
  fuelPct?: number | null;
  fuelLevelPct?: number | null;
  lowFuelAlertState?: 'ok' | 'low' | 'critical' | null;
  odometerKm?: number | null;
}

export interface SocketDeviceSettingsPayload {
  deviceId: number;
  activePreset?: 'max_tracking' | 'balanced' | 'battery_friendly' | 'custom';
  reportIntervalS?: number;
  sleepMode?: 'off' | 'time' | 'shock' | 'acc';
  angleUploadDeg?: number;
  shockSensitivity?: number;
  moveRadiusM?: number;
  overspeedKmh?: number;
  distanceTrackingM?: number | null;
  lowVoltageAlarmV?: number;
  timezoneOffset?: string;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  lastStatusRaw?: string | null;
  lastStatusAt?: string | null;
  settingsSyncedAt?: string | null;
  fuelProfile?: 'voge_cu525' | 'motorcycle_generic' | 'car_generic' | 'custom';
  riderCargoKg?: number;
  fuelRemainingL?: number | null;
  fuelTankCapacityL?: number;
  fuelLPer100Km?: number;
  fuelPricePerLiter?: number;
  fuelPct?: number | null;
  lowFuelThresholdPct?: number;
  lowFuelAlertState?: 'ok' | 'low' | 'critical';
  odometerKm?: number;
}

export interface SocketStatusPayload {
  deviceId: number;
  imei?: string;
  status?: 'online' | 'offline';
  online?: boolean;
}

export interface SocketDeviceDataPayload {
  deviceId: number;
  imei: string;
  frameType: string;
  rawPayload: string;
  receivedAt: string;
}

export interface SocketCommandResultPayload {
  commandId: number;
  deviceId: number;
  status: string;
  errorMsg?: string;
  responsePayload?: string;
  timestamp: string;
}

export interface SocketAlertPayload {
  id: number;
  deviceId: number;
  type: string;
  severity?: 'info' | 'warning' | 'critical';
  message: string;
  createdAt?: string;
}

export interface TelemetrySocketHandlers {
  onConnectChange: (connected: boolean) => void;
  onPosition: (payload: SocketPositionPayload) => void;
  onDeviceStatus: (payload: SocketStatusPayload) => void;
  onDeviceData: (payload: SocketDeviceDataPayload) => void;
  onDeviceSettings?: (payload: SocketDeviceSettingsPayload) => void;
  onCommandResult: (payload: SocketCommandResultPayload) => void;
  onAlert: (payload: SocketAlertPayload) => void;
}

let socketInstance: Socket | null = null;
let serverReconnectTimer: ReturnType<typeof setTimeout> | null = null;

function clearServerReconnectTimer() {
  if (serverReconnectTimer) {
    clearTimeout(serverReconnectTimer);
    serverReconnectTimer = null;
  }
}

export function isTelemetrySocketConnected(): boolean {
  return Boolean(socketInstance?.connected);
}

export async function connectTelemetrySocket(
  token: string,
  activeDeviceId: number,
  handlers: TelemetrySocketHandlers,
): Promise<Socket> {
  clearServerReconnectTimer();
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  const wsUrl = await resolveWsBaseUrl();
  const socket = io(wsUrl, {
    auth: (cb) => {
      void getAccessToken()
        .then((fresh) => cb({ token: fresh ?? token }))
        .catch(() => cb({ token }));
    },
    transports: ['polling', 'websocket'],
    tryAllTransports: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
  });

  socket.on('connect', () => {
    clearServerReconnectTimer();
    handlers.onConnectChange(true);
    if (activeDeviceId > 0) {
      socket.emit('subscribe_device', activeDeviceId);
    }
  });

  socket.on('disconnect', (reason) => {
    handlers.onConnectChange(false);
    if (reason === 'io server disconnect' && socketInstance === socket) {
      clearServerReconnectTimer();
      serverReconnectTimer = setTimeout(() => {
        serverReconnectTimer = null;
        if (socketInstance !== socket) return;
        void api.refreshSessionToken().finally(() => {
          if (socketInstance === socket && !socket.connected) {
            socket.connect();
          }
        });
      }, 2000);
    }
  });

  socket.on('connect_error', (err) => {
    if (__DEV__) {
      console.warn('[WS] connect_error:', err?.message ?? err);
    }
    handlers.onConnectChange(false);
  });

  socket.on('position', handlers.onPosition);
  socket.on('device_status', handlers.onDeviceStatus);
  socket.on('device_data', handlers.onDeviceData);
  if (handlers.onDeviceSettings) {
    socket.on('device_settings', handlers.onDeviceSettings);
  }
  socket.on('command_result', handlers.onCommandResult);
  socket.on('alert', handlers.onAlert);

  socketInstance = socket;
  return socket;
}

export function subscribeSocketDevice(deviceId: number) {
  if (socketInstance?.connected && deviceId > 0) {
    socketInstance.emit('subscribe_device', deviceId);
  }
}

export function disconnectTelemetrySocket() {
  clearServerReconnectTimer();
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
