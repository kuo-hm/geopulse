import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';
import type {
  ActivePresetValue,
  AlertSeverity,
  FuelProfileKey,
  LowFuelAlertState,
  SleepMode,
} from '@/lib/api/types';
import { useTelemetryStore } from '@/store/use-telemetry-store';

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, '') ??
  'http://localhost:8080/ws';

let socketInstance: Socket | null = null;
let currentSubscribedDeviceId = 0;
let lastCommandEventSignature: string | null = null;
let lastDataEventSignature: string | null = null;

export interface TelemetrySocketCallbacks {
  onCommandResult?: (deviceId: number) => void;
  onAlertReceived?: () => void;
}

export function subscribeTelemetryDevice(deviceId: number): void {
  currentSubscribedDeviceId = deviceId;
  if (socketInstance?.connected && deviceId > 0) {
    socketInstance.emit('subscribe_device', deviceId);
  }
}

export function connectTelemetrySocket(
  token: string,
  callbacks?: TelemetrySocketCallbacks,
): Socket {
  if (socketInstance) {
    socketInstance.disconnect();
  }

  const socket = io(WS_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
  });

  socket.on('connect', () => {
    useTelemetryStore.getState().setSocketConnected(true);
    if (currentSubscribedDeviceId > 0) {
      socket.emit('subscribe_device', currentSubscribedDeviceId);
    }
  });

  socket.on('disconnect', () => {
    useTelemetryStore.getState().setSocketConnected(false);
  });

  socket.on(
    'position',
    (payload: {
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
      fuelRemainingL?: number | null;
      fuelTankCapacityL?: number | null;
      fuelPct?: number | null;
      fuelLevelPct?: number | null;
      lowFuelAlertState?: LowFuelAlertState | null;
      odometerKm?: number | null;
    }) => {
      const resolvedLongitude = payload.lon ?? payload.lng;
      if (resolvedLongitude === undefined) return;
      useTelemetryStore.getState().applyLivePosition({
        deviceId: payload.deviceId,
        lat: payload.lat,
        lng: resolvedLongitude,
        speedKmh: payload.speedKmh,
        course: payload.course,
        accOn: payload.accOn,
        batteryPct: payload.batteryPct,
        externalVoltageV: payload.externalVoltageV,
        externalPowerConnected: payload.externalPowerConnected,
        fuelRemainingL: payload.fuelRemainingL,
        fuelTankCapacityL: payload.fuelTankCapacityL,
        fuelLevelPct: payload.fuelPct ?? payload.fuelLevelPct ?? undefined,
        lowFuelAlertState: payload.lowFuelAlertState,
        odometerKm: payload.odometerKm,
      });
    },
  );

  socket.on(
    'device_settings',
    (payload: {
      deviceId: number;
      activePreset?: ActivePresetValue;
      reportIntervalS?: number;
      sleepMode?: SleepMode;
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
      fuelProfile?: FuelProfileKey;
      riderCargoKg?: number;
      fuelRemainingL?: number | null;
      fuelTankCapacityL?: number | null;
      fuelLPer100Km?: number;
      fuelPricePerLiter?: number;
      fuelPct?: number | null;
      lowFuelThresholdPct?: number;
      lowFuelAlertState?: LowFuelAlertState;
      odometerKm?: number;
    }) => {
      const { deviceId, fuelPct, ...remainingSettings } = payload;
      useTelemetryStore.getState().applyDeviceSettings(deviceId, {
        ...remainingSettings,
        ...(fuelPct != null ? { fuelPct: Math.round(fuelPct) } : {}),
      });
    },
  );

  socket.on(
    'device_status',
    (payload: {
      deviceId: number;
      status?: 'online' | 'offline';
      online?: boolean;
    }) => {
      const isOnline = payload.status
        ? payload.status === 'online'
        : Boolean(payload.online);
      useTelemetryStore.getState().setDeviceOnline(payload.deviceId, isOnline);
    },
  );

  socket.on(
    'device_data',
    (payload: {
      deviceId: number;
      imei: string;
      frameType: string;
      rawPayload: string;
      receivedAt: string;
    }) => {
      const signature = `${payload.deviceId}:${payload.receivedAt}:${payload.rawPayload}`;
      if (signature === lastDataEventSignature) return;
      lastDataEventSignature = signature;

      useTelemetryStore
        .getState()
        .recordDeviceDataEvent(
          payload.deviceId,
          `${payload.frameType.toUpperCase()} frame`,
          `Received ${payload.frameType}: ${payload.rawPayload}`,
          payload.receivedAt,
        );
    },
  );

  socket.on(
    'command_result',
    (payload: {
      commandId: number;
      deviceId: number;
      status: string;
      errorMsg?: string;
      responsePayload?: string;
      timestamp: string;
    }) => {
      const signature = `${payload.commandId}:${payload.status}:${payload.timestamp}`;
      if (signature === lastCommandEventSignature) return;
      lastCommandEventSignature = signature;

      const summaryMessage =
        payload.status === 'failed'
          ? `Gateway failed command #${payload.commandId}: ${payload.errorMsg ?? 'error'}`
          : payload.responsePayload
            ? `Acked #${payload.commandId}: ${payload.responsePayload}`
            : `Gateway ${payload.status} command #${payload.commandId}`;

      useTelemetryStore
        .getState()
        .recordDeviceDataEvent(
          payload.deviceId,
          `CMD ${payload.status}`,
          summaryMessage,
          payload.timestamp,
        );
      callbacks?.onCommandResult?.(payload.deviceId);
    },
  );

  socket.on(
    'alert',
    (payload: {
      id: number;
      deviceId: number;
      type: string;
      severity?: AlertSeverity;
      message: string;
    }) => {
      useTelemetryStore.getState().pushAlert({
        id: String(payload.id),
        title: payload.message,
        severity: payload.severity ?? 'critical',
      });
      callbacks?.onAlertReceived?.();
    },
  );

  socketInstance = socket;
  return socket;
}

export function disconnectTelemetrySocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
