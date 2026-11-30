import { STORAGE_KEYS, useTelemetryStore } from '@/store/use-telemetry-store';
import type { AuthResponse } from './types';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ??
  'http://localhost:8080/api';

const PUBLIC_OR_AUTH_PREFIXES = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/verify-email',
  '/auth/google',
  '/share/',
] as const;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function getStorageItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(key);
}

function isPublicOrAuthEndpoint(path: string): boolean {
  return PUBLIC_OR_AUTH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

// Deduplicates concurrent refresh attempts when multiple queries fail with 401 together.
let activeRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (activeRefreshPromise) return activeRefreshPromise;

  const refreshToken =
    useTelemetryStore.getState().refreshToken ??
    getStorageItem(STORAGE_KEYS.refreshToken);
  if (!refreshToken) {
    return null;
  }

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) return null;
      const tokens = (await response.json()) as AuthResponse;
      useTelemetryStore
        .getState()
        .setTokens(tokens.accessToken, tokens.refreshToken);
      return tokens.accessToken;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function extractErrorMessage(response: Response): Promise<string> {
  const responseText = await response.text().catch(() => response.statusText);
  try {
    const parsed = JSON.parse(responseText) as { message?: string | string[] };
    if (Array.isArray(parsed.message)) return parsed.message.join(', ');
    if (typeof parsed.message === 'string' && parsed.message) {
      return parsed.message;
    }
  } catch {
    // Plain text response; fall through to raw text.
  }
  return responseText || `HTTP ${response.status}`;
}

export interface RequestOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { skipAuthRefresh, ...fetchInit } = options;
  const headers = new Headers(fetchInit.headers);
  if (!headers.has('Content-Type') && fetchInit.body) {
    headers.set('Content-Type', 'application/json');
  }

  const accessToken =
    useTelemetryStore.getState().accessToken ??
    getStorageItem(STORAGE_KEYS.accessToken);
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let response = await fetch(`${API_BASE}${path}`, { ...fetchInit, headers });

  const shouldAttemptRefresh =
    response.status === 401 &&
    !skipAuthRefresh &&
    !isPublicOrAuthEndpoint(path);

  if (shouldAttemptRefresh) {
    const refreshedAccessToken = await refreshAccessToken();
    if (refreshedAccessToken) {
      headers.set('Authorization', `Bearer ${refreshedAccessToken}`);
      response = await fetch(`${API_BASE}${path}`, { ...fetchInit, headers });
    } else {
      useTelemetryStore.getState().clearAuth();
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/login')
      ) {
        window.location.href = '/login';
      }
      throw new ApiError(401, 'Session expired. Please sign in again.');
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorMessage(response));
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/csv')) {
    return (await response.text()) as T;
  }

  return (await response.json()) as T;
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  patch: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  delete: <T = void>(path: string, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'DELETE',
    }),
};
