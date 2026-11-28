import { Platform } from 'react-native';

export const COLORS = {
  bg: '#09090b',
  surface: '#111114',
  surfaceElevated: '#18181b',
  surfaceGlass: 'rgba(17, 17, 20, 0.88)',
  border: '#27272a',
  borderBright: '#3f3f46',

  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  textDim: '#71717a',

  cyan: '#22d3ee',
  cyanBright: '#67e8f9',
  cyanDim: 'rgba(34, 211, 238, 0.14)',
  cyanBorder: 'rgba(34, 211, 238, 0.35)',

  emerald: '#10b981',
  emeraldDim: 'rgba(16, 185, 129, 0.14)',
  emeraldBorder: 'rgba(16, 185, 129, 0.35)',

  amber: '#f59e0b',
  amberDim: 'rgba(245, 158, 11, 0.14)',
  amberBorder: 'rgba(245, 158, 11, 0.35)',

  rose: '#f43f5e',
  roseDim: 'rgba(244, 63, 94, 0.14)',
  roseBorder: 'rgba(244, 63, 94, 0.38)',
} as const;

export const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'] as ('tabular-nums')[],
};
