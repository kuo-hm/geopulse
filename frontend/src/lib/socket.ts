import { io, type Socket } from 'socket.io-client';
import { useTelemetryStore } from '@/store/use-telemetry-store';

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, '') ?? 'http://localhost:8080/ws';

let socketInstance: Socket | null = null;

export function connectTelemetrySocket(token: string, activeDeviceId: number): Socket {
  if (socketInstance) {
    socketInstance.disconnect();
  }

  const socket = io(WS_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
  });

  socket.on('connect', () => {
    useTelemetryStore.getState().setSocketConnected(true);
    socket.emit('subscribe_device', activeDeviceId);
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
      lowFuelAlertState?: 'ok' | 'low' | 'critical' | null;
      odometerKm?: number | null;
    }) => {
      useTelemetryStore.getState().applyLivePosition({
        deviceId: payload.deviceId,
        lat: payload.lat,
        lng: payload.lon ?? payload.lng ?? 0,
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
    }) => {
      const { deviceId, fuelPct, ...rest } = payload;
      useTelemetryStore.getState().applyDeviceSettings(deviceId, {
        ...rest,
        ...(fuelPct != null ? { fuelPct: Math.round(fuelPct) } : {}),
      });
    },
  );

  socket.on(
    'device_status',
    (payload: { deviceId: number; status?: 'online' | 'offline'; online?: boolean }) => {
      const isOnline = payload.status ? payload.status === 'online' : Boolean(payload.online);
      useTelemetryStore.getState().setDeviceOnline(payload.deviceId, isOnline);
    },
  );

  socket.on(
    'device_data',
    (payload: { deviceId: number; imei: string; frameType: string; rawPayload: string; receivedAt: string }) => {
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
      const msg =
        payload.status === 'failed'
          ? `Gateway failed command #${payload.commandId}: ${payload.errorMsg ?? 'error'}`
          : payload.responsePayload
            ? `Acked #${payload.commandId}: ${payload.responsePayload}`
            : `Gateway ${payload.status} command #${payload.commandId}`;
      useTelemetryStore
        .getState()
        .recordDeviceDataEvent(payload.deviceId, `CMD ${payload.status}`, msg, payload.timestamp);
    },
  );

  socket.on(
    'alert',
    (payload: { id: number; deviceId: number; type: string; message: string }) => {
      useTelemetryStore.getState().pushAlert({
        id: String(payload.id),
        title: payload.message,
        severity: 'critical',
      });
    },
  );

  socketInstance = socket;
  return socket;
}

export function disconnectTelemetrySocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
