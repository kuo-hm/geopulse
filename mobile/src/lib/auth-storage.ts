import * as SecureStore from 'expo-secure-store';

const KEYS = {
  ACCESS_TOKEN: 'geopulse_access_token',
  REFRESH_TOKEN: 'geopulse_refresh_token',
  USER_JSON: 'geopulse_user_json',
  BIOMETRIC_ENABLED: 'geopulse_biometric_enabled',
  BIOMETRIC_CMD_GUARD: 'geopulse_biometric_cmd_guard',
  ACTIVE_DEVICE_ID: 'geopulse_active_device_id',
  API_URL_OVERRIDE: 'geopulse_api_url_override',
  PUSH_TOKEN: 'geopulse_push_token',
} as const;

export interface StoredUser {
  id: number;
  email: string;
  name?: string | null;
  emailVerified?: boolean;
  emailAlertsEnabled?: boolean;
}

export async function saveSessionTokens(
  accessToken: string,
  refreshToken: string,
  user?: StoredUser | null,
): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, accessToken),
    SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, refreshToken),
    user ? SecureStore.setItemAsync(KEYS.USER_JSON, JSON.stringify(user)) : Promise.resolve(),
  ]);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
}

export async function getStoredUser(): Promise<StoredUser | null> {
  const raw = await SecureStore.getItemAsync(KEYS.USER_JSON);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export async function saveStoredUser(user: StoredUser): Promise<void> {
  await SecureStore.setItemAsync(KEYS.USER_JSON, JSON.stringify(user));
}

export async function clearSessionTokens(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN),
    SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN),
    SecureStore.deleteItemAsync(KEYS.USER_JSON),
  ]);
}

export async function getBiometricLoginEnabled(): Promise<boolean> {
  const val = await SecureStore.getItemAsync(KEYS.BIOMETRIC_ENABLED);
  return val === 'true';
}

export async function setBiometricLoginEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(KEYS.BIOMETRIC_ENABLED, enabled ? 'true' : 'false');
}

export async function getBiometricCommandGuard(): Promise<boolean> {
  const val = await SecureStore.getItemAsync(KEYS.BIOMETRIC_CMD_GUARD);
  return val !== 'false'; // enabled by default when biometrics are active
}

export async function setBiometricCommandGuard(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(KEYS.BIOMETRIC_CMD_GUARD, enabled ? 'true' : 'false');
}

export async function getStoredActiveDeviceId(): Promise<number | null> {
  const val = await SecureStore.getItemAsync(KEYS.ACTIVE_DEVICE_ID);
  if (!val) return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function setStoredActiveDeviceId(deviceId: number): Promise<void> {
  await SecureStore.setItemAsync(KEYS.ACTIVE_DEVICE_ID, String(deviceId));
}

export async function getApiUrlOverride(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.API_URL_OVERRIDE);
}

export async function setApiUrlOverride(url: string | null): Promise<void> {
  if (!url || !url.trim()) {
    await SecureStore.deleteItemAsync(KEYS.API_URL_OVERRIDE);
  } else {
    await SecureStore.setItemAsync(KEYS.API_URL_OVERRIDE, url.trim().replace(/\/+$/, ''));
  }
}

export async function getStoredPushToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEYS.PUSH_TOKEN);
}

export async function setStoredPushToken(token: string | null): Promise<void> {
  if (!token) {
    await SecureStore.deleteItemAsync(KEYS.PUSH_TOKEN);
  } else {
    await SecureStore.setItemAsync(KEYS.PUSH_TOKEN, token);
  }
}
