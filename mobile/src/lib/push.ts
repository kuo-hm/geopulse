import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { COLORS } from '../theme/tokens';
import { api } from './api';
import { getStoredPushToken, setStoredPushToken } from './auth-storage';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface PushNotificationTapPayload {
  alertId?: number;
  deviceId?: number;
  type?: string;
  severity?: string;
}

function parseTapPayload(data: Record<string, unknown> | undefined): PushNotificationTapPayload {
  if (!data) return {};
  const rawDeviceId = Number(data.deviceId);
  const rawAlertId = Number(data.alertId);
  return {
    deviceId: Number.isFinite(rawDeviceId) && rawDeviceId > 0 ? rawDeviceId : undefined,
    alertId: Number.isFinite(rawAlertId) && rawAlertId > 0 ? rawAlertId : undefined,
    type: typeof data.type === 'string' ? data.type : undefined,
    severity: typeof data.severity === 'string' ? data.severity : undefined,
  };
}

export async function configureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('critical-alarms', {
    name: 'Critical Vehicle Alarms',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 350, 200, 350],
    lightColor: COLORS.rose,
    sound: 'default',
  });

  await Notifications.setNotificationChannelAsync('telemetry-updates', {
    name: 'Telemetry & Geofence Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: COLORS.cyan,
    sound: 'default',
  });
}

export async function registerExpoPushToken(): Promise<{
  token: string | null;
  status: string;
}> {
  await configureNotificationChannels();

  if (!Device.isDevice) {
    return { token: null, status: 'Physical device required for push tokens' };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return { token: null, status: 'Push permission denied' };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  const pushResponse = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );
  const token = pushResponse.data;

  await api.registerPushToken(
    Platform.OS === 'ios' ? 'ios' : 'android',
    token,
  );
  await setStoredPushToken(token);

  return { token, status: 'Registered' };
}

export async function unregisterExpoPushToken(): Promise<void> {
  const token = await getStoredPushToken();
  if (!token) return;
  try {
    await api.removePushTokenByValue(token);
  } catch {
    // best-effort cleanup on logout
  } finally {
    await setStoredPushToken(null);
  }
}

export function subscribePushNotificationTaps(
  onTap: (payload: PushNotificationTapPayload) => void,
): () => void {
  const handleResponse = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const data = response.notification.request.content.data as
      | Record<string, unknown>
      | undefined;
    onTap(parseTapPayload(data));
  };

  void Notifications.getLastNotificationResponseAsync()
    .then(handleResponse)
    .catch(() => undefined);

  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    handleResponse(response);
  });

  return () => sub.remove();
}
