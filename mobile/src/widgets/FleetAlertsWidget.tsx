import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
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
import type { FleetAlertsWidgetProps } from './types';

const FleetAlertsWidgetLayout = (
  props: FleetAlertsWidgetProps,
  _env: WidgetEnvironment,
) => {
  'widget';

  const hasAlerts = props.alertCount > 0;
  const alertBg = hasAlerts ? '#4c0519' : '#064e3b';
  const alertColor = hasAlerts ? '#fb7185' : '#34d399';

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
        <Text
          color="#22d3ee"
          maxLines={1}
          style={{ fontSize: 12, fontWeight: 'bold', letterSpacing: 1 }}
        >
          GEOPULSE FLEET
        </Text>
        <Spacer modifiers={[width(10)]} />
        <Box
          contentAlignment="center"
          modifiers={[
            background(alertBg),
            cornerRadius(10),
            padding(8, 4, 8, 4),
          ]}
        >
          <Text
            color={alertColor}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: 'bold' }}
          >
            {`${props.alertCount} ALERTS`}
          </Text>
        </Box>
      </Row>

      <Spacer modifiers={[height(10)]} />

      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Column
          modifiers={[
            width(136),
            background('#1b1d26'),
            cornerRadius(12),
            padding(10, 8, 10, 8),
          ]}
        >
          <Text color="#9ca3af" style={{ fontSize: 10, fontWeight: 'bold' }}>
            ONLINE
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color="#34d399" style={{ fontSize: 20, fontWeight: 'bold' }}>
            {String(props.onlineCount)}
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
          <Text color="#9ca3af" style={{ fontSize: 10, fontWeight: 'bold' }}>
            OFFLINE
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color="#9ca3af" style={{ fontSize: 20, fontWeight: 'bold' }}>
            {String(props.offlineCount)}
          </Text>
        </Column>
      </Row>

      <Spacer modifiers={[height(8)]} />

      <Column
        modifiers={[
          fillMaxWidth(),
          background('#181920'),
          cornerRadius(10),
          padding(10, 6, 10, 6),
        ]}
      >
        <Text color="#f4f4f5" maxLines={1} style={{ fontSize: 11, fontWeight: 'bold' }}>
          {props.latestAlertTitle}
        </Text>
        <Text color="#71717a" maxLines={1} style={{ fontSize: 10 }}>
          {props.latestAlertTime}
        </Text>
      </Column>
    </Column>
  );
};

export const FleetAlertsWidget = createWidget<FleetAlertsWidgetProps>(
  'FleetAlertsWidget',
  FleetAlertsWidgetLayout,
  {
    onlineCount: 0,
    offlineCount: 0,
    alertCount: 0,
    latestAlertTitle: 'All systems nominal',
    latestAlertTime: 'Just now',
  },
);

export default FleetAlertsWidget;
