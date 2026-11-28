import { Box, Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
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
import type { QuickControlsWidgetProps } from './types';

const QuickControlsWidgetLayout = (
  props: QuickControlsWidgetProps,
  _env: WidgetEnvironment,
) => {
  'widget';

  const statusText = props.immobilized
    ? 'IMMOBILIZED'
    : props.armed
      ? 'ALARM ON'
      : 'READY';
  const statusColor = props.immobilized
    ? '#fb7185'
    : props.armed
      ? '#34d399'
      : '#22d3ee';
  const statusBg = props.immobilized
    ? '#4c0519'
    : props.armed
      ? '#064e3b'
      : '#164e63';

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
            {props.summaryLine}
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
            {statusText}
          </Text>
        </Box>
      </Row>

      <Spacer modifiers={[height(12)]} />

      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Button
          key="locate"
          onClick={() => undefined}
          colors={{ containerColor: '#164e63', contentColor: '#22d3ee' }}
          contentPadding={{ start: 12, top: 8, end: 12, bottom: 8 }}
          modifiers={[cornerRadius(12)]}
        >
          <Text color="#22d3ee" style={{ fontSize: 12, fontWeight: 'bold' }}>
            Locate
          </Text>
        </Button>

        <Spacer modifiers={[width(8)]} />

        <Button
          key="arm"
          onClick={() => ({ armed: !props.armed })}
          colors={{
            containerColor: props.armed ? '#27272a' : '#064e3b',
            contentColor: props.armed ? '#f4f4f5' : '#34d399',
          }}
          contentPadding={{ start: 10, top: 8, end: 10, bottom: 8 }}
          modifiers={[cornerRadius(12)]}
        >
          <Text
            color={props.armed ? '#f4f4f5' : '#34d399'}
            style={{ fontSize: 12, fontWeight: 'bold' }}
          >
            {props.armed ? 'Alarm Off' : 'Alarm On'}
          </Text>
        </Button>

        <Spacer modifiers={[width(8)]} />

        <Button
          key="cut_oil"
          onClick={() => undefined}
          colors={{
            containerColor: props.immobilized ? '#064e3b' : '#4c0519',
            contentColor: props.immobilized ? '#34d399' : '#fb7185',
          }}
          contentPadding={{ start: 12, top: 8, end: 12, bottom: 8 }}
          modifiers={[cornerRadius(12)]}
        >
          <Text
            color={props.immobilized ? '#34d399' : '#fb7185'}
            style={{ fontSize: 12, fontWeight: 'bold' }}
          >
            {props.immobilized ? 'Resume' : 'Cut Oil'}
          </Text>
        </Button>
      </Row>
    </Column>
  );
};

export const QuickControlsWidget = createWidget<QuickControlsWidgetProps>(
  'QuickControlsWidget',
  QuickControlsWidgetLayout,
  {
    deviceId: 0,
    deviceName: 'GeoPulse Controls',
    armed: false,
    immobilized: false,
    online: false,
    summaryLine: 'OFFLINE · Tap command',
  },
);

export default QuickControlsWidget;
