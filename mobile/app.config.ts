import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAndroidManifest } from 'expo/config-plugins';

const resolvedGoogleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim() || undefined;

const withCleartextHttp = (config: ExpoConfig): ExpoConfig =>
  withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:usesCleartextTraffic'] = 'true';
    }
    return cfg;
  });

export default ({ config }: ConfigContext): ExpoConfig =>
  withCleartextHttp({
  ...config,
  name: 'GeoPulse',
  slug: 'geopulse-mobile',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'geopulse',
  userInterfaceStyle: 'dark',
  backgroundColor: '#09090b',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.geopulse.mobile',
    infoPlist: {
      NSFaceIDUsageDescription:
        'Allow GeoPulse to use Face ID to unlock your fleet and protect critical immobilizer commands.',
      NSLocationWhenInUseUsageDescription:
        'Allow GeoPulse to show your position relative to tracked vehicles and geofences.',
    },
  },
  android: {
    package: 'com.geopulse.mobile',
    ...(resolvedGoogleServicesFile ? { googleServicesFile: resolvedGoogleServicesFile } : {}),
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#09090b',
    },
    permissions: [
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.POST_NOTIFICATIONS',
    ],
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? '',
      },
    },
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#09090b',
        image: './assets/splash-icon.png',
        imageWidth: 180,
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission:
          'Allow GeoPulse to use Face ID / Fingerprint for fast sign-in and critical command confirmation.',
      },
    ],
    'expo-secure-store',
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#22d3ee',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Allow GeoPulse to show your location on the tactical map.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow GeoPulse to attach fuel receipt photos.',
        cameraPermission: 'Allow GeoPulse to take fuel receipt and pump photos.',
      },
    ],
    'expo-maps',
    'expo-background-task',
    'expo-web-browser',
    [
      'expo-widgets',
      {
        enableAndroid: true,
        widgets: [
          {
            name: 'VehicleTelemetryWidget',
            displayName: 'GeoPulse Vehicle',
            description: 'Live speed, status, fuel, and battery for your active vehicle.',
            android: {
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'both',
            },
            ios: {
              supportedFamilies: ['systemSmall', 'systemMedium'],
            },
          },
          {
            name: 'QuickControlsWidget',
            displayName: 'GeoPulse Quick Controls',
            description: 'Locate now, arm/disarm security, and quick immobilizer access.',
            android: {
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'both',
            },
            ios: {
              supportedFamilies: ['systemMedium'],
            },
          },
          {
            name: 'FleetAlertsWidget',
            displayName: 'GeoPulse Fleet & Alerts',
            description: 'Online/offline fleet summary and active critical alerts.',
            android: {
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'both',
            },
            ios: {
              supportedFamilies: ['systemSmall', 'systemMedium'],
            },
          },
          {
            name: 'MaintenanceWidget',
            displayName: 'GeoPulse Maintenance',
            description: 'Upcoming Voge CU525 oil, belt, brake, and filter intervals.',
            android: {
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'both',
            },
            ios: {
              supportedFamilies: ['systemSmall', 'systemMedium'],
            },
          },
        ],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  runtimeVersion: '1.0.0',
  updates: {
    enabled: true,
    url: 'https://u.expo.dev/fbda43ae-eb81-4f5c-9c3f-3919bc8b33c4',
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
    requestHeaders: {
      'expo-channel-name': 'production',
    },
  },
  extra: {
    eas: {
      projectId: 'fbda43ae-eb81-4f5c-9c3f-3919bc8b33c4',
    },
  },
});
