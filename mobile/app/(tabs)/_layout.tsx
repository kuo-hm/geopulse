import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs } from 'expo-router';
import React from 'react';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS } from '../../src/theme/tokens';

export default function TabsLayout() {
  const { alerts } = useTelemetry();
  const unreadCount = alerts.filter((a) => !a.acknowledgedAt).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.cyan,
        tabBarInactiveTintColor: COLORS.textDim,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
      screenListeners={{
        tabPress: () => {
          void Haptics.selectionAsync();
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Cockpit',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="navigate" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="playback"
        options={{
          title: 'Playback',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="play-circle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="geofences"
        options={{
          title: 'Geofences',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-checkmark-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="controls"
        options={{
          title: 'Controls',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.rose, color: COLORS.text, fontSize: 10 },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="terminal-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="maintenance"
        options={{
          title: 'Service',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="build-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
