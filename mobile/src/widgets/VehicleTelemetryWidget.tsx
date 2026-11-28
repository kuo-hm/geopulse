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
  const fuelColor =
    props.lowFuelState === 'critical'
      ? '#fb7185'
      : props.lowFuelState === 'low'
        ? '#fbbf24'
        : '#22d3ee';
  const fuelLabel =
    props.fuelRemainingL != null
      ? `FUEL ${props.fuelRemainingL.toFixed(1)}L (${props.fuelPct}%)${props.lowFuelState !== 'ok' ? ' · REFILL' : ''}`
      : `FUEL ${props.fuelPct}%`;
  const batProgress = Math.max(0, Math.min(1, props.batteryPct / 100));
  const batColor = props.bikePowerCut
    ? '#fb7185'
    : props.batteryPct < 25
      ? '#fbbf24'
      : '#34d399';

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
          <Text color="#9ca3af" maxLines={1} style={{ fontSize: 10 }}>
            {`${props.accOn ? 'ACC ON' : 'PARKED'} · ${props.presetLabel} · ${props.plateNumber}`}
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
          <Text color="#22d3ee" maxLines={1} style={{ fontSize: 20, fontWeight: 'bold' }}>
            {`${props.speedKmh} km/h`}
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color="#9ca3af" maxLines={1} style={{ fontSize: 10 }}>
            {props.rangeKm != null
              ? `~${props.rangeKm} km · ${Math.round(props.odometerKm)} odo`
              : `${Math.round(props.odometerKm)} km odo`}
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
            <Text color={fuelColor} maxLines={1} style={{ fontSize: 10, fontWeight: 'bold' }}>
              {fuelLabel}
            </Text>
          </Row>
          <Spacer modifiers={[height(3)]} />
          <LinearProgressIndicator
            progress={fuelProgress}
            color={fuelColor}
            trackColor="#27272a"
            modifiers={[fillMaxWidth(), height(5), cornerRadius(3)]}
          />
          <Spacer modifiers={[height(6)]} />
          <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
            <Text
              color={props.bikePowerCut ? '#fb7185' : '#9ca3af'}
              maxLines={1}
              style={{ fontSize: 10 }}
            >
              {`${props.bikePowerLabel} · TRK ${props.batteryPct}%`}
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
    fuelRemainingL: null,
    fuelTankCapacityL: 15,
    rangeKm: null,
    lowFuelState: 'ok',
    batteryPct: 100,
    bikePowerLabel: '12V OK',
    bikePowerCut: false,
    accOn: false,
    presetLabel: 'BALANCED',
    odometerKm: 0,
    lastSeen: 'Waiting for sync',
    armed: false,
  },
);

export default VehicleTelemetryWidget;
