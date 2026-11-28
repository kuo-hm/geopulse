import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authenticateWithBiometrics, getBiometricCapabilities } from '../../src/lib/biometrics';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

export default function BiometricLockScreen() {
  const { user, unlockWithBiometricsSuccess, signOut } = useTelemetry();
  const [label, setLabel] = useState('Fingerprint');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const pulse = useRef(new Animated.Value(0)).current;
  const didAutoPromptRef = useRef(false);
  const unlockingRef = useRef(false);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [pulse]);

  const triggerBiometric = useCallback(async () => {
    if (unlockingRef.current) return;
    unlockingRef.current = true;
    setErrorMsg(null);
    setUnlocking(true);
    try {
      const caps = await getBiometricCapabilities();
      setLabel(caps.label);
      const res = await authenticateWithBiometrics(
        `Unlock GeoPulse (${user?.email ?? 'Operator'})`,
        'Use Password',
      );
      if (!res.success) {
        setErrorMsg(res.error ?? 'Authentication cancelled');
        return;
      }
      const ok = await unlockWithBiometricsSuccess();
      if (!ok) {
        setErrorMsg('Session expired. Please sign in with your password.');
      }
    } finally {
      unlockingRef.current = false;
      setUnlocking(false);
    }
  }, [unlockWithBiometricsSuccess, user?.email]);

  useEffect(() => {
    if (didAutoPromptRef.current) return;
    didAutoPromptRef.current = true;
    const timer = setTimeout(() => {
      void triggerBiometric();
    }, 350);
    return () => clearTimeout(timer);
  }, [triggerBiometric]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.kicker}>BIOMETRIC UPLINK LOCK</Text>
        <Text style={styles.title}>GeoPulse Protected</Text>
        {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}

        <View style={styles.sensorWrap}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <Pressable
            disabled={unlocking}
            onPress={triggerBiometric}
            style={({ pressed }) => [
              styles.sensorButton,
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            {unlocking ? (
              <ActivityIndicator size="large" color={COLORS.cyan} />
            ) : (
              <Ionicons name="finger-print" size={56} color={COLORS.cyanBright} />
            )}
          </Pressable>
        </View>

        <Text style={styles.hint}>Tap sensor icon to unlock with {label}</Text>
        {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

        <Pressable onPress={() => void signOut()} style={styles.fallbackBtn}>
          <Text style={styles.fallbackText}>Sign in with password instead</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  kicker: {
    color: COLORS.cyan,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 2.5,
  },
  title: {
    marginTop: 8,
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
  },
  email: {
    marginTop: 6,
    color: COLORS.textMuted,
    fontSize: 14,
  },
  sensorWrap: {
    marginVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 2,
    borderColor: COLORS.cyan,
  },
  sensorButton: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  error: {
    marginTop: 14,
    color: COLORS.rose,
    fontSize: 13,
    textAlign: 'center',
  },
  fallbackBtn: {
    marginTop: 32,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  fallbackText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
