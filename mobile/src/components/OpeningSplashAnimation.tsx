import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { COLORS, MONO_FONT } from '../theme/tokens';

interface OpeningSplashAnimationProps {
  ready: boolean;
  onFinish?: () => void;
}

export function OpeningSplashAnimation({ ready, onFinish }: OpeningSplashAnimationProps) {
  const [done, setDone] = useState(false);

  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const titleSlide = useRef(new Animated.Value(18)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const scanBar = useRef(new Animated.Value(0)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    const runSequence = async () => {
      await SplashScreen.hideAsync().catch(() => undefined);
      if (cancelled) return;

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      Animated.parallel([
        // Expanding radar rings
        Animated.timing(ring1, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(180),
          Animated.timing(ring2, {
            toValue: 1,
            duration: 1100,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        // Core emblem spring
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        }),
        // Wordmark & telemetry ticker
        Animated.sequence([
          Animated.delay(240),
          Animated.parallel([
            Animated.timing(titleSlide, {
              toValue: 0,
              duration: 450,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(titleOpacity, {
              toValue: 1,
              duration: 450,
              useNativeDriver: true,
            }),
          ]),
        ]),
        // Progress scan bar
        Animated.sequence([
          Animated.delay(280),
          Animated.timing(scanBar, {
            toValue: 1,
            duration: 850,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
        ]),
      ]).start();

      setTimeout(() => {
        if (cancelled) return;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        Animated.parallel([
          Animated.timing(containerOpacity, {
            toValue: 0,
            duration: 360,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(containerScale, {
            toValue: 1.06,
            duration: 360,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => {
          if (!cancelled) {
            setDone(true);
            onFinish?.();
          }
        });
      }, 1300);
    };

    void runSequence();

    return () => {
      cancelled = true;
    };
  }, [
    ready,
    ring1,
    ring2,
    logoScale,
    logoOpacity,
    titleSlide,
    titleOpacity,
    scanBar,
    containerOpacity,
    containerScale,
    onFinish,
  ]);

  if (done) return null;

  const ring1Scale = ring1.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.5] });
  const ring1Opacity = ring1.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.85, 0.4, 0] });
  const ring2Scale = ring2.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.2] });
  const ring2Opacity = ring2.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.75, 0.35, 0] });
  const barWidth = scanBar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <LinearGradient
        colors={['#09090b', '#0b141a', '#09090b']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.center}>
        <Animated.View
          style={[
            styles.radarRing,
            {
              opacity: ring1Opacity,
              transform: [{ scale: ring1Scale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.radarRing,
            styles.radarRingInner,
            {
              opacity: ring2Opacity,
              transform: [{ scale: ring2Scale }],
            },
          ]}
        />

        <Animated.View
          style={[
            styles.emblem,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <View style={styles.emblemOuterRing}>
            <View style={styles.emblemInnerCore} />
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.titleBlock,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleSlide }],
            },
          ]}
        >
          <Text style={styles.wordmark}>GEOPULSE</Text>
          <Text style={styles.subtitle}>TACTICAL GPS TELEMETRY</Text>

          <View style={styles.scanTrack}>
            <Animated.View style={[styles.scanFill, { width: barWidth }]} />
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1.5,
    borderColor: COLORS.cyan,
  },
  radarRingInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderColor: COLORS.cyanBright,
  },
  emblem: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  emblemOuterRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemInnerCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.cyanBright,
  },
  titleBlock: {
    marginTop: 28,
    alignItems: 'center',
  },
  wordmark: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 6,
  },
  subtitle: {
    marginTop: 6,
    color: COLORS.cyan,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 2.5,
  },
  scanTrack: {
    marginTop: 18,
    width: 160,
    height: 2,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  scanFill: {
    height: '100%',
    backgroundColor: COLORS.cyanBright,
  },
});
