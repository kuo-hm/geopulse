const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? 'http://localhost:8080/api';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    email: string;
    name?: string | null;
    emailVerified?: boolean;
  };
}

export interface ApiDevice {
  id: number;
  imei: string;
  name: string;
  model: string;
  online: boolean;
  lastLat?: number | null;
  lastLng?: number | null;
  lastSpeedKmh?: number | null;
  lastCourse?: number | null;
  lastBatteryMv?: number | null;
  fuelLevelPct?: number | null;
  accOn?: boolean | null;
  oilCut?: boolean | null;
  armed?: boolean | null;
  fuelLPer100Km?: number | null;
  fuelPricePerLiter?: number | null;
  lastSeenAt?: string | null;
}

export interface ApiGeofence {
  id: number;
  name: string;
  type: 'circle' | 'polygon';
  centerLat?: number | null;
  centerLng?: number | null;
  radiusM?: number | null;
  polygon?: [number, number][] | null;
  alertOnEnter: boolean;
  alertOnExit: boolean;
}

export interface ApiAlert {
  id: number;
  deviceId: number;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  acknowledgedAt?: string | null;
  createdAt: string;
}

class ApiClient {
  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('geopulse_access_token');
  }

  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('geopulse_refresh_token');
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let res = await fetch(`${API_BASE}${path}`, { ...init, headers });

    if (res.status === 401 && this.getRefreshToken()) {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.getRefreshToken() }),
      });
      if (refreshRes.ok) {
        const tokens = (await refreshRes.json()) as AuthResponse;
        localStorage.setItem('geopulse_access_token', tokens.accessToken);
        localStorage.setItem('geopulse_refresh_token', tokens.refreshToken);
        headers.set('Authorization', `Bearer ${tokens.accessToken}`);
        res = await fetch(`${API_BASE}${path}`, { ...init, headers });
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(text || `HTTP ${res.status}`);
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

  getGoogleAuthUrl() {
    return this.request<{ url: string }>('/auth/google');
  }

  verifyEmail(token: string) {
    return this.request<{ verified: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  listDevices() {
    return this.request<ApiDevice[]>('/devices');
  }

  bindDevice(input: { imei: string; name: string; model?: string; fuelLPer100Km?: number }) {
    return this.request<ApiDevice>('/devices', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  sendCommand(
    deviceId: number,
    type: 'cut_oil' | 'resume_oil' | 'arm' | 'disarm' | 'locate' | 'clear_alarm',
  ) {
    return this.request<{ id: number; status: string }>(`/devices/${deviceId}/commands`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  }

  listGeofences() {
    return this.request<ApiGeofence[]>('/geofences');
  }

  createGeofence(payload: {
    name: string;
    type: 'circle' | 'polygon';
    centerLat?: number;
    centerLng?: number;
    radiusM?: number;
    polygon?: [number, number][];
    alertOnEnter: boolean;
    alertOnExit: boolean;
  }) {
    return this.request<ApiGeofence>('/geofences', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listAlerts() {
    return this.request<{ items: ApiAlert[] }>('/alerts?unacknowledgedOnly=true');
  }

  ackAlert(alertId: number) {
    return this.request<void>(`/alerts/${alertId}/ack`, { method: 'POST' });
  }

  getSummaryCsvUrl(deviceId: number, from: string, to: string) {
    return `${API_BASE}/devices/${deviceId}/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&format=csv`;
  }

  getPublicShare(token: string) {
    return this.request<{
      deviceName: string;
      imei: string;
      online: boolean;
      lastLat: number;
      lastLng: number;
      lastSpeedKmh: number;
      accOn: boolean;
      lastSeenAt: string;
    }>(`/share/${token}`);
  }
}

export const api = new ApiClient();
