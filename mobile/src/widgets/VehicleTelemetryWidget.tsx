import {
  Box,
  Column,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { VehicleTelemetryWidgetProps } from './types';

const VehicleTelemetryWidgetLayout = (
  props: VehicleTelemetryWidgetProps,
  _env: WidgetEnvironment,
) => {
  'widget';

  const isCritical =
    props.statusLabel === 'IMMOBILIZED' || props.statusLabel === 'OFFLINE';
  const isIdle = props.statusLabel === 'IDLE';
  const statusColor = isCritical ? '#fb7185' : isIdle ? '#fbbf24' : '#34d399';
  const statusBg = isCritical ? '#4c0519' : isIdle ? '#451a03' : '#064e3b';

  const fuelProgress = Math.max(0, Math.min(1, props.fuelPct / 100));
  const batProgress = Math.max(0, Math.min(1, props.batteryPct / 100));
  const batColor = props.batteryPct < 25 ? '#fbbf24' : '#34d399';

  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background('#111217'),
        cornerRadius(22),
        paddingAll(14),
      ]}
      horizontalAlignment="start"
      verticalAlignment="top"
    >
      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Column modifiers={[width(170)]}>
          <Text
            color="#f4f4f5"
            maxLines={1}
            style={{ fontSize: 15, fontWeight: 'bold' }}
          >
            {props.deviceName}
          </Text>
          <Text color="#9ca3af" maxLines={1} style={{ fontSize: 11 }}>
            {props.plateNumber}
          </Text>
        </Column>
        <Spacer modifiers={[width(8)]} />
        <Box
          contentAlignment="center"
          modifiers={[
            background(statusBg),
            cornerRadius(10),
            padding(8, 4, 8, 4),
          ]}
        >
          <Text
            color={statusColor}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: 'bold' }}
          >
            {props.statusLabel}
          </Text>
        </Box>
      </Row>

      <Spacer modifiers={[height(10)]} />

      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Column
          modifiers={[
            width(118),
            background('#1b1d26'),
            cornerRadius(12),
            padding(10, 8, 10, 8),
          ]}
        >
          <Text color="#9ca3af" style={{ fontSize: 10, fontWeight: 'bold' }}>
            SPEED
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color="#22d3ee" maxLines={1} style={{ fontSize: 22, fontWeight: 'bold' }}>
            {`${props.speedKmh} km/h`}
          </Text>
        </Column>

        <Spacer modifiers={[width(8)]} />

        <Column
          modifiers={[
            fillMaxWidth(),
            background('#1b1d26'),
            cornerRadius(12),
            padding(10, 8, 10, 8),
          ]}
        >
          <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
            <Text color="#9ca3af" style={{ fontSize: 10 }}>
              {`FUEL ${props.fuelPct}%`}
            </Text>
          </Row>
          <Spacer modifiers={[height(3)]} />
          <LinearProgressIndicator
            progress={fuelProgress}
            color="#22d3ee"
            trackColor="#27272a"
            modifiers={[fillMaxWidth(), height(5), cornerRadius(3)]}
          />
          <Spacer modifiers={[height(6)]} />
          <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
            <Text color="#9ca3af" style={{ fontSize: 10 }}>
              {`BAT ${props.batteryPct}%`}
            </Text>
          </Row>
          <Spacer modifiers={[height(3)]} />
          <LinearProgressIndicator
            progress={batProgress}
            color={batColor}
            trackColor="#27272a"
            modifiers={[fillMaxWidth(), height(5), cornerRadius(3)]}
          />
        </Column>
      </Row>

      <Spacer modifiers={[height(8)]} />

      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Text
          color={props.armed ? '#34d399' : '#71717a'}
          maxLines={1}
          style={{ fontSize: 10, fontWeight: 'bold' }}
        >
          {props.armed ? 'ALARM ON' : 'ALARM OFF'}
        </Text>
        <Spacer modifiers={[width(8)]} />
        <Text color="#71717a" maxLines={1} style={{ fontSize: 10 }}>
          {`·  ${props.lastSeen}`}
        </Text>
      </Row>
    </Column>
  );
};

export const VehicleTelemetryWidget = createWidget<VehicleTelemetryWidgetProps>(
  'VehicleTelemetryWidget',
  VehicleTelemetryWidgetLayout,
  {
    deviceId: 0,
    deviceName: 'GeoPulse Unit',
    plateNumber: '—',
    statusLabel: 'OFFLINE',
    speedKmh: 0,
    fuelPct: 0,
    batteryPct: 100,
    lastSeen: 'Waiting for sync',
    armed: false,
  },
);

export default VehicleTelemetryWidget;
