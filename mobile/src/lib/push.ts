import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { COLORS } from '../theme/tokens';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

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

  return { token, status: 'Registered' };
}
