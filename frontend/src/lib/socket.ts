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
      batteryMv?: number;
      fuelPct?: number | null;
      fuelLevelPct?: number | null;
    }) => {
      useTelemetryStore.getState().applyLivePosition({
        deviceId: payload.deviceId,
        lat: payload.lat,
        lng: payload.lon ?? payload.lng ?? 0,
        speedKmh: payload.speedKmh,
        course: payload.course,
        accOn: payload.accOn,
        batteryMv: payload.batteryMv,
        fuelLevelPct: payload.fuelPct ?? payload.fuelLevelPct ?? undefined,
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
