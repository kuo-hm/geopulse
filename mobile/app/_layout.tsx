import * as Linking from 'expo-linking';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FeedbackProvider } from '../src/components/FeedbackProvider';
import { OpeningSplashAnimation } from '../src/components/OpeningSplashAnimation';
import { api } from '../src/lib/api';
import { subscribePushNotificationTaps } from '../src/lib/push';
import { TelemetryProvider, useTelemetry } from '../src/store/TelemetryProvider';
import { COLORS } from '../src/theme/tokens';
import '../src/widgets/background-sync';
import { registerWidgetBackgroundSync } from '../src/widgets/background-sync';
import { subscribeWidgetInteractions } from '../src/widgets/widget-sync';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const {
    hydrated,
    authenticated,
    biometricLocked,
    activeDevice,
    setActiveDeviceId,
    setDeviceCommandPatch,
  } = useTelemetry();
  const segments = useSegments();
  const router = useRouter();

  // Register background widget sync & widget button interactions once hydrated
  useEffect(() => {
    if (!hydrated || !authenticated) return;
    void registerWidgetBackgroundSync().catch(() => undefined);

    return subscribeWidgetInteractions((event) => {
      if (biometricLocked || event.source !== 'QuickControlsWidget') return;
      const target = String(event.target ?? '').toLowerCase();

      if (target.includes('locate') && activeDevice) {
        void api.sendCommand(activeDevice.id, 'locate').catch(() => undefined);
        return;
      }

      if (target.includes('arm') && activeDevice) {
        const nextArmed = !activeDevice.armed;
        setDeviceCommandPatch(activeDevice.id, { armed: nextArmed });
        void api
          .sendCommand(activeDevice.id, nextArmed ? 'arm' : 'disarm')
          .catch(() => undefined);
        return;
      }

      if (target.includes('cut_oil') && activeDevice) {
        if (activeDevice.immobilized) {
          setDeviceCommandPatch(activeDevice.id, { immobilized: false });
          void api.sendCommand(activeDevice.id, 'resume_oil').catch(() => undefined);
          return;
        }
        router.push({
          pathname: '/(tabs)/controls',
          params: { action: 'cut_oil' },
        });
      }
    });
  }, [hydrated, authenticated, biometricLocked, activeDevice, setDeviceCommandPatch, router]);

  // Handle widget / push deep links (geopulse://...)
  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) return;
      const parsed = Linking.parse(url);
      const deviceIdParam = parsed.queryParams?.deviceId;
      if (deviceIdParam) {
        const id = Number(deviceIdParam);
        if (Number.isFinite(id) && id > 0) setActiveDeviceId(id);
      }
      if (!authenticated || biometricLocked) return;

      if (parsed.path === 'controls') {
        router.push({
          pathname: '/(tabs)/controls',
          params: {
            action: typeof parsed.queryParams?.action === 'string' ? parsed.queryParams.action : undefined,
            tab: typeof parsed.queryParams?.tab === 'string' ? parsed.queryParams.tab : undefined,
          },
        });
      }
    };

    void Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener('url', (event) => handleUrl(event.url));
    return () => sub.remove();
  }, [authenticated, biometricLocked, router, setActiveDeviceId]);

  // Handle Knock / Expo push notification taps
  useEffect(() => {
    if (!authenticated || biometricLocked) return;
    return subscribePushNotificationTaps((payload) => {
      if (payload.deviceId) {
        setActiveDeviceId(payload.deviceId);
      }
      if (payload.type === 'maintenance_due' || payload.type === 'maintenance_overdue') {
        router.push('/(tabs)/maintenance');
        return;
      }
      if (payload.deviceId) {
        router.push('/(tabs)');
      }
    });
  }, [authenticated, biometricLocked, router, setActiveDeviceId]);

  // Auth & Biometric gate routing
  useEffect(() => {
    if (!hydrated) return;
    const segs = segments as string[];
    const inAuthGroup = segs[0] === '(auth)';
    const onBiometricScreen = segs[1] === 'biometric-lock';

    if (!authenticated) {
      if (!inAuthGroup || onBiometricScreen) {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (biometricLocked) {
      if (!onBiometricScreen) {
        router.replace('/(auth)/biometric-lock');
      }
      return;
    }

    if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [hydrated, authenticated, biometricLocked, segments, router]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.bg },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <OpeningSplashAnimation ready={hydrated} />
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(COLORS.bg).catch(() => undefined);
  }, []);

  return (
    <SafeAreaProvider>
      <TelemetryProvider>
        <FeedbackProvider>
          <RootNavigator />
        </FeedbackProvider>
      </TelemetryProvider>
    </SafeAreaProvider>
  );
}
