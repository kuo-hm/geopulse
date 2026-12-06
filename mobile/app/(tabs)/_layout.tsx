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
        tabBarItemStyle: {
          paddingHorizontal: 0,
          minWidth: 0,
        },
        tabBarLabelStyle: {
          fontSize: 10,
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
          title: 'Map',
          tabBarIcon: ({ color }) => (
            <Ionicons name="navigate" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="playback"
        options={{
          title: 'Trips',
          tabBarIcon: ({ color }) => (
            <Ionicons name="play-circle-outline" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="geofences"
        options={{
          title: 'Zones',
          tabBarIcon: ({ color }) => (
            <Ionicons name="shield-checkmark-outline" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="controls"
        options={{
          title: 'Controls',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.rose, color: COLORS.text, fontSize: 10 },
          tabBarIcon: ({ color }) => (
            <Ionicons name="terminal-outline" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="fuel"
        options={{
          title: 'Fuel',
          tabBarIcon: ({ color }) => (
            <Ionicons name="water-outline" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color }) => (
            <Ionicons name="stats-chart-outline" size={20} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="maintenance"
        options={{
          title: 'Service',
          tabBarIcon: ({ color }) => (
            <Ionicons name="build-outline" size={20} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
