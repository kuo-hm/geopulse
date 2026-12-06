import {
  clearSessionTokens,
  getAccessToken,
  getApiUrlOverride,
  getRefreshToken,
  saveSessionTokens,
  type StoredUser,
} from './auth-storage';

const DEFAULT_API_BASE =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') ?? 'http://185.215.167.70:8088/api';

const DEFAULT_WS_BASE =
  process.env.EXPO_PUBLIC_WS_URL?.replace(/\/+$/, '') ?? 'http://185.215.167.70:8088/ws';

export async function resolveApiBaseUrl(): Promise<string> {
  const override = await getApiUrlOverride();
  return override || DEFAULT_API_BASE;
}

export async function resolveWsBaseUrl(): Promise<string> {
  const override = await getApiUrlOverride();
  if (!override) return DEFAULT_WS_BASE;
  return override.replace(/\/api$/i, '') + '/ws';
}

export type CobanCommandType =
  | 'reset_factory'
  | 'locate'
  | 'set_interval'
  | 'set_multi_tracking'
  | 'clear_alarm'
  | 'set_move'
  | 'set_geofence'
  | 'set_overspeed'
  | 'set_timezone'
  | 'cut_oil'
  | 'resume_oil'
  | 'arm'
  | 'disarm'
  | 'switch_sms_mode'
  | 'set_angle_upload'
  | 'query_status'
  | 'reboot'
  | 'set_sleep'
  | 'set_distance_tracking'
  | 'voice_monitor'
  | 'low_battery_alarm'
  | 'set_shock_sensitivity'
  | 'cancel_tracking'
  | 'set_low_voltage_alarm';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
}

export type TrackerPresetKey = 'max_tracking' | 'balanced' | 'battery_friendly';
export type ActivePresetValue = TrackerPresetKey | 'custom';

export interface ApiMaintenanceItem {
  id: number;
  deviceId: number;
  key: string;
  name: string;
  category: 'engine' | 'drivetrain' | 'brakes' | 'fluids' | 'chassis' | 'other';
  intervalKm: number | null;
  intervalMonths: number | null;
  warnBeforeKm: number;
  warnBeforeDays: number;
  lastServiceKm: number | null;
  lastServiceAt: string | null;
  notes: string | null;
  alertState: 'ok' | 'due_soon' | 'overdue';
  enabled: boolean;
  status: 'unconfigured' | 'ok' | 'due_soon' | 'overdue';
  nextDueKm: number | null;
  remainingKm: number | null;
  nextDueAt: string | null;
  remainingDays: number | null;
  progressPct: number;
}

export interface ApiMaintenanceSummary {
  deviceId: number;
  odometerKm: number;
  overdueCount: number;
  dueSoonCount: number;
  okCount: number;
  unconfiguredCount: number;
  items: ApiMaintenanceItem[];
}

export interface ApiMaintenanceLog {
  id: number;
  itemId: number;
  deviceId: number;
  itemName: string;
  category: string;
  serviceKm: number;
  serviceAt: string;
  cost: number | null;
  notes: string | null;
}

export interface ApiMaintenanceSpecGroup {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

export interface ApiMaintenanceSpecs {
  deviceId: number;
  profile: string;
  title: string;
  groups: ApiMaintenanceSpecGroup[];
}
export type FuelProfileKey = 'voge_cu525' | 'motorcycle_generic' | 'car_generic' | 'custom';

export interface ApiFuelLog {
  id: number;
  deviceId: number;
  eventType: 'full_tank' | 'add_liters' | 'set_level';
  litersAdded: number;
  tankLevelAfterL: number;
  pricePerLiter?: number | null;
  totalCost?: number | null;
  odometerKm: number;
  lat?: number | null;
  lon?: number | null;
  locationName?: string | null;
  note?: string | null;
  receiptImage?: string | null;
  recordedAt: string;
}

export interface ApiFuelLogsSummary {
  totalLitersAdded: number;
  totalCost: number;
  avgPricePerLiter: number | null;
  refillCount: number;
  lastRefillAt: string | null;
}

export interface ApiDevice {
  id: number;
  imei: string;
  name: string;
  plateNumber?: string | null;
  vehicleType: 'car' | 'motorcycle' | 'truck' | 'van' | 'asset';
  status: 'online' | 'offline';
  motionState?: 'moving' | 'idle' | 'parked';
  lastLat?: number | null;
  lastLon?: number | null;
  lastSpeedKmh?: number | null;
  lastCourse?: number | null;
  batteryPct?: number | null;
  externalVoltageV?: number | null;
  externalPowerConnected?: boolean | null;
  fuelPct?: number | null;
  accOn?: boolean | null;
  immobilized?: boolean | null;
  armed?: boolean | null;
  fuelLPer100Km?: number | null;
  fuelPricePerLiter?: number | null;
  fuelTankCapacityL?: number | null;
  fuelProfile?: FuelProfileKey | null;
  riderCargoKg?: number | null;
  fuelRemainingL?: number | null;
  lowFuelThresholdPct?: number | null;
  lowFuelAlertState?: 'ok' | 'low' | 'critical' | null;
  odometerKm?: number | null;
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
  lastSeenAt?: string | null;
}

export interface ApiDeviceShare {
  id: number;
  deviceId: number;
  sharedWithEmail?: string | null;
  shareToken?: string | null;
  permission: 'view' | 'control';
  expiresAt?: string | null;
  createdAt: string;
}

export interface ApiGeofence {
  id: number;
  name: string;
  fenceType: 'circle' | 'polygon';
  centerLat?: number | null;
  centerLon?: number | null;
  radiusM?: number | null;
  polygonCoords?: [number, number][] | null;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  active: boolean;
}

export interface ApiAlert {
  id: number;
  deviceId: number;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  lat?: number | null;
  lon?: number | null;
  acknowledgedAt?: string | null;
  createdAt: string;
}

export interface ApiTripSegment {
  startTime: string;
  endTime: string;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  durationMin: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  pointCount: number;
}

export interface ApiStopSegment {
  startTime: string;
  endTime: string;
  durationMin: number;
  lat: number;
  lon: number;
}

export interface ApiSummaryReport {
  deviceId: number;
  deviceName: string;
  imei: string;
  from: string;
  to: string;
  totalDistanceKm: number;
  tripCount: number;
  stopCount: number;
  totalDriveMin: number;
  totalStopMin: number;
  maxSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  overspeedCount: number;
  alarmCounts: Record<string, number>;
}

export interface ApiPosition {
  id: number;
  deviceId: number;
  lat: number;
  lon: number;
  speedKmh: number;
  course: number;
  fuelLevelPct?: number | null;
  accOn?: boolean | null;
  recordedAt: string;
}

export interface ApiCommand {
  id: number;
  deviceId: number;
  commandType: string;
  rawCommand: string;
  status: 'pending' | 'sent' | 'acked' | 'failed' | 'cancelled';
  errorMsg?: string | null;
  responsePayload?: string | null;
  createdAt: string;
  dispatchedAt?: string | null;
  sentAt?: string | null;
  ackedAt?: string | null;
  expiresAt?: string | null;
}

export interface ApiPushToken {
  id: number;
  platform: 'ios' | 'android' | 'web';
  provider: 'fcm' | 'expo' | 'apns';
  token: string;
  createdAt: string;
}

class MobileApiClient {
  private refreshPromise: Promise<string | null> | null = null;

  private async refreshAccessToken(baseUrl: string): Promise<string | null> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) return null;

        const res = await fetch(`${baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            await clearSessionTokens();
          }
          return null;
        }

        const tokens = (await res.json()) as AuthResponse;
        await saveSessionTokens(tokens.accessToken, tokens.refreshToken, tokens.user);
        return tokens.accessToken;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async refreshSessionToken(): Promise<string | null> {
    const baseUrl = await resolveApiBaseUrl();
    return this.refreshAccessToken(baseUrl);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const baseUrl = await resolveApiBaseUrl();
    const token = await getAccessToken();
    const headers = new Headers(init.headers);

    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let res = await fetch(`${baseUrl}${path}`, { ...init, headers });

    if (res.status === 401) {
      const nextToken = await this.refreshAccessToken(baseUrl);
      if (nextToken) {
        headers.set('Authorization', `Bearer ${nextToken}`);
        res = await fetch(`${baseUrl}${path}`, { ...init, headers });
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      let message = text || `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { message?: string | string[] };
        if (Array.isArray(parsed.message)) {
          message = parsed.message.join(', ');
        } else if (typeof parsed.message === 'string' && parsed.message) {
          message = parsed.message;
        }
      } catch {
        // plain text response
      }
      throw new Error(message);
    }

    if (res.status === 204) return undefined as T;
    const ct = res.headers.get('content-type') ?? '';
    if (ct.includes('text/csv')) {
      return (await res.text()) as T;
    }
    return (await res.json()) as T;
  }

  login(email: string, password: string) {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  register(email: string, password: string, name: string) {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
  }

  refresh(refreshToken: string) {
    return this.request<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }

  logout(refreshToken: string) {
    return this.request<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }

  loginWithGoogleIdToken(idToken: string) {
    return this.request<AuthResponse>('/auth/google/token', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  }

  forgotPassword(email: string) {
    return this.request<{ ok: boolean }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  resetPassword(token: string, newPassword: string) {
    return this.request<{ ok: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  }

  verifyEmail(token: string) {
    return this.request<{ verified: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  resendVerification() {
    return this.request<{ ok: boolean }>('/auth/resend-verification', {
      method: 'POST',
    });
  }

  getMe() {
    return this.request<StoredUser>('/auth/me');
  }

  updateMe(payload: { name?: string; emailAlertsEnabled?: boolean }) {
    return this.request<StoredUser>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  listDevices() {
    return this.request<ApiDevice[]>('/devices');
  }

  getDevice(id: number) {
    return this.request<ApiDevice>(`/devices/${id}`);
  }

  bindDevice(input: {
    imei: string;
    name: string;
    plateNumber?: string;
    vehicleType?: 'car' | 'motorcycle' | 'truck' | 'van' | 'asset';
    fuelLPer100Km?: number;
  }) {
    return this.request<ApiDevice>('/devices', {
      method: 'POST',
      body: JSON.stringify({
        imei: input.imei,
        name: input.name,
        ...(input.plateNumber ? { plateNumber: input.plateNumber } : {}),
        vehicleType: input.vehicleType ?? 'car',
        ...(input.fuelLPer100Km !== undefined ? { fuelLPer100Km: input.fuelLPer100Km } : {}),
      }),
    });
  }

  updateDevice(
    id: number,
    payload: {
      name?: string;
      plateNumber?: string;
      vehicleType?: 'car' | 'motorcycle' | 'truck' | 'van' | 'asset';
      overspeedKmh?: number;
      odometerKm?: number;
      fuelLPer100Km?: number;
      fuelPricePerLiter?: number;
      fuelTankCapacityL?: number;
      fuelProfile?: FuelProfileKey;
      riderCargoKg?: number;
      lowFuelThresholdPct?: number;
    },
  ) {
    return this.request<ApiDevice>(`/devices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  logFuel(
    deviceId: number,
    payload: {
      mode: 'full_tank' | 'add_liters' | 'set_level';
      liters?: number;
      percent?: number;
      pricePerLiter?: number;
      totalCost?: number;
      lat?: number;
      lon?: number;
      locationName?: string;
      note?: string;
      receiptImage?: string;
      recordedAt?: string;
      odometerKm?: number;
    },
  ) {
    return this.request<{ device: ApiDevice; log: ApiFuelLog }>(`/devices/${deviceId}/fuel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listFuelLogs(deviceId: number, limit = 50) {
    return this.request<{ items: ApiFuelLog[]; summary?: ApiFuelLogsSummary }>(
      `/devices/${deviceId}/fuel/logs?limit=${limit}`,
    );
  }

  deleteFuelLog(deviceId: number, logId: number) {
    return this.request<{ deleted: boolean; id: number }>(
      `/devices/${deviceId}/fuel/logs/${logId}`,
      { method: 'DELETE' },
    );
  }

  deleteDevice(id: number) {
    return this.request<void>(`/devices/${id}`, { method: 'DELETE' });
  }

  listShares(deviceId: number) {
    return this.request<ApiDeviceShare[]>(`/devices/${deviceId}/shares`);
  }

  createShare(
    deviceId: number,
    payload: {
      sharedWithEmail?: string;
      permission?: 'view' | 'control';
      expiresInHours?: number;
    },
  ) {
    return this.request<ApiDeviceShare>(`/devices/${deviceId}/shares`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  removeShare(deviceId: number, shareId: number) {
    return this.request<void>(`/devices/${deviceId}/shares/${shareId}`, {
      method: 'DELETE',
    });
  }

  sendCommand(deviceId: number, commandType: CobanCommandType, params?: Record<string, unknown>) {
    return this.request<{ id: number; status: string }>(`/devices/${deviceId}/commands`, {
      method: 'POST',
      body: JSON.stringify({
        commandType,
        ...(params ? { params } : {}),
      }),
    });
  }

  applyPreset(deviceId: number, preset: TrackerPresetKey) {
    return this.request<{ preset: TrackerPresetKey; device: ApiDevice; commands: ApiCommand[] }>(
      `/devices/${deviceId}/commands/preset`,
      {
        method: 'POST',
        body: JSON.stringify({ preset }),
      },
    );
  }

  listCommands(deviceId: number, limit = 50) {
    return this.request<{ items: ApiCommand[]; nextCursor: number | null }>(
      `/devices/${deviceId}/commands?limit=${limit}`,
    );
  }

  retryCommand(deviceId: number, commandId: number) {
    return this.request<ApiCommand>(`/devices/${deviceId}/commands/${commandId}/retry`, {
      method: 'POST',
    });
  }

  cancelCommand(deviceId: number, commandId: number) {
    return this.request<ApiCommand>(`/devices/${deviceId}/commands/${commandId}`, {
      method: 'DELETE',
    });
  }

  listGeofences() {
    return this.request<ApiGeofence[]>('/geofences');
  }

  createGeofence(
    payload:
      | {
          name: string;
          fenceType: 'circle';
          centerLat: number;
          centerLon: number;
          radiusM: number;
          alertOnEnter: boolean;
          alertOnExit: boolean;
        }
      | {
          name: string;
          fenceType: 'polygon';
          polygonCoords: [number, number][];
          alertOnEnter: boolean;
          alertOnExit: boolean;
        },
  ) {
    return this.request<ApiGeofence>('/geofences', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateGeofence(
    id: number,
    payload: {
      name?: string;
      centerLat?: number;
      centerLon?: number;
      radiusM?: number;
      polygonCoords?: [number, number][];
      alertOnEnter?: boolean;
      alertOnExit?: boolean;
      active?: boolean;
    },
  ) {
    return this.request<ApiGeofence>(`/geofences/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deleteGeofence(id: number) {
    return this.request<void>(`/geofences/${id}`, { method: 'DELETE' });
  }

  bindGeofence(deviceId: number, geofenceId: number) {
    return this.request<{ ok: boolean }>(`/devices/${deviceId}/geofences/${geofenceId}`, {
      method: 'POST',
    });
  }

  unbindGeofence(deviceId: number, geofenceId: number) {
    return this.request<void>(`/devices/${deviceId}/geofences/${geofenceId}`, {
      method: 'DELETE',
    });
  }

  listAlerts(unacknowledgedOnly = false, limit = 50) {
    return this.request<{ items: ApiAlert[]; nextCursor: number | null }>(
      `/alerts?unacknowledgedOnly=${unacknowledgedOnly}&limit=${limit}`,
    );
  }

  ackAlert(alertId: number) {
    return this.request<void>(`/alerts/${alertId}/ack`, { method: 'POST' });
  }

  ackAllAlerts() {
    return this.request<void>('/alerts/ack-all', { method: 'POST' });
  }

  getSummary(deviceId: number, from: string, to: string) {
    return this.request<ApiSummaryReport>(
      `/devices/${deviceId}/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
  }

  getSummaryCsv(deviceId: number, from: string, to: string) {
    return this.request<string>(
      `/devices/${deviceId}/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&format=csv`,
    );
  }

  getTrips(deviceId: number, from: string, to: string) {
    return this.request<{
      deviceId: number;
      from: string;
      to: string;
      tripCount: number;
      trips: ApiTripSegment[];
    }>(`/devices/${deviceId}/trips?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  }

  getStops(deviceId: number, from: string, to: string) {
    return this.request<{
      deviceId: number;
      from: string;
      to: string;
      stopCount: number;
      stops: ApiStopSegment[];
    }>(
      `/devices/${deviceId}/reports/stops?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
  }

  getPositions(deviceId: number, from: string, to: string, limit = 1000, after?: number) {
    const qs = new URLSearchParams({
      from,
      to,
      limit: String(limit),
      ...(after !== undefined ? { after: String(after) } : {}),
    });
    return this.request<{ items: ApiPosition[]; nextCursor: number | null }>(
      `/devices/${deviceId}/positions?${qs.toString()}`,
    );
  }

  getPositionsBatch(
    deviceId: number,
    ranges: Array<{ id: string; from: string; to: string }>,
    limitPerRange = 1000,
  ) {
    return this.request<{
      deviceId: number;
      tracks: Array<{ id: string; from: string; to: string; items: ApiPosition[] }>;
    }>(`/devices/${deviceId}/positions/batch`, {
      method: 'POST',
      body: JSON.stringify({ ranges, limitPerRange }),
    });
  }

  registerPushToken(platform: 'ios' | 'android' | 'web', token: string) {
    return this.request<ApiPushToken>('/notifications/push-tokens', {
      method: 'POST',
      body: JSON.stringify({ platform, provider: 'expo', token }),
    });
  }

  listPushTokens() {
    return this.request<ApiPushToken[]>('/notifications/push-tokens');
  }

  removePushToken(id: number) {
    return this.request<void>(`/notifications/push-tokens/${id}`, { method: 'DELETE' });
  }

  removePushTokenByValue(token: string) {
    return this.request<void>('/notifications/push-tokens/by-token', {
      method: 'DELETE',
      body: JSON.stringify({ token }),
    });
  }

  sendTestPush() {
    return this.request<{
      ok: boolean;
      provider: 'knock' | 'disabled';
      workflowRunId?: string;
      reason?: string;
    }>('/notifications/push-tokens/test', {
      method: 'POST',
    });
  }

  getMaintenance(deviceId: number) {
    return this.request<ApiMaintenanceSummary>(`/devices/${deviceId}/maintenance`);
  }

  seedMaintenancePreset(
    deviceId: number,
    profile: 'voge_cu525_belt' | 'voge_cu525_chain' = 'voge_cu525_belt',
  ) {
    return this.request<ApiMaintenanceSummary>(`/devices/${deviceId}/maintenance/preset`, {
      method: 'POST',
      body: JSON.stringify({ profile }),
    });
  }

  createMaintenanceItem(
    deviceId: number,
    payload: {
      name: string;
      category?: 'engine' | 'drivetrain' | 'brakes' | 'fluids' | 'chassis' | 'other';
      intervalKm?: number | null;
      intervalMonths?: number | null;
      warnBeforeKm?: number;
      warnBeforeDays?: number;
      lastServiceKm?: number | null;
      lastServiceAt?: string | null;
      notes?: string | null;
    },
  ) {
    return this.request<ApiMaintenanceItem>(`/devices/${deviceId}/maintenance`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  deleteMaintenanceItem(deviceId: number, itemId: number) {
    return this.request<void>(`/devices/${deviceId}/maintenance/${itemId}`, {
      method: 'DELETE',
    });
  }

  logMaintenanceService(
    deviceId: number,
    itemId: number,
    payload: {
      serviceKm: number;
      serviceAt?: string;
      cost?: number | null;
      notes?: string | null;
    },
  ) {
    return this.request<{ log: ApiMaintenanceLog; item: ApiMaintenanceItem }>(
      `/devices/${deviceId}/maintenance/${itemId}/log`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  }

  getMaintenanceLogs(deviceId: number, limit = 30) {
    return this.request<ApiMaintenanceLog[]>(`/devices/${deviceId}/maintenance/logs?limit=${limit}`);
  }

  getMaintenanceSpecs(deviceId: number) {
    return this.request<ApiMaintenanceSpecs>(`/devices/${deviceId}/maintenance/specs`);
  }
}

export const api = new MobileApiClient();
