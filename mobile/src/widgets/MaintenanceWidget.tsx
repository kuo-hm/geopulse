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
import type { MaintenanceWidgetProps } from './types';

const MaintenanceWidgetLayout = (
  props: MaintenanceWidgetProps,
  _env: WidgetEnvironment,
) => {
  'widget';

  const hasOverdue = props.overdueCount > 0;
  const hasDue = props.dueSoonCount > 0;
  const badgeText = hasOverdue
    ? `${props.overdueCount} OVERDUE`
    : hasDue
      ? `${props.dueSoonCount} DUE`
      : 'ALL OK';
  const badgeColor = hasOverdue ? '#fb7185' : hasDue ? '#fbbf24' : '#34d399';
  const badgeBg = hasOverdue ? '#4c0519' : hasDue ? '#451a03' : '#064e3b';

  const items = props.items.slice(0, 3);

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
        <Column modifiers={[width(175)]}>
          <Text
            color="#f4f4f5"
            maxLines={1}
            style={{ fontSize: 14, fontWeight: 'bold' }}
          >
            {`${props.deviceName} · Service`}
          </Text>
          <Text color="#9ca3af" maxLines={1} style={{ fontSize: 10 }}>
            {`ODO ${Math.round(props.odometerKm).toLocaleString()} km`}
          </Text>
        </Column>
        <Spacer modifiers={[width(8)]} />
        <Box
          contentAlignment="center"
          modifiers={[
            background(badgeBg),
            cornerRadius(10),
            padding(8, 4, 8, 4),
          ]}
        >
          <Text
            color={badgeColor}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: 'bold' }}
          >
            {badgeText}
          </Text>
        </Box>
      </Row>

      <Spacer modifiers={[height(8)]} />

      {items.length === 0 ? (
        <Box
          modifiers={[
            fillMaxWidth(),
            background('#1a1d24'),
            cornerRadius(12),
            paddingAll(12),
          ]}
        >
          <Text color="#9ca3af" style={{ fontSize: 11 }}>
            Open GeoPulse → Maintenance to load Voge CU525 schedule.
          </Text>
        </Box>
      ) : (
        <Column modifiers={[fillMaxWidth()]}>
          {items.map((item, idx) => {
            const color =
              item.status === 'overdue'
                ? '#fb7185'
                : item.status === 'due_soon'
                  ? '#fbbf24'
                  : item.status === 'unconfigured'
                    ? '#71717a'
                    : '#34d399';
            const progress = Math.max(0.04, Math.min(1, item.progressPct / 100));
            return (
              <Column key={`${item.name}-${idx}`} modifiers={[fillMaxWidth()]}>
                <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
                  <Text
                    color="#e4e4e7"
                    maxLines={1}
                    modifiers={[width(160)]}
                    style={{ fontSize: 11, fontWeight: 'bold' }}
                  >
                    {item.name}
                  </Text>
                  <Spacer modifiers={[width(6)]} />
                  <Text
                    color={color}
                    maxLines={1}
                    style={{ fontSize: 10, fontWeight: 'bold' }}
                  >
                    {item.rightLabel}
                  </Text>
                </Row>
                <Spacer modifiers={[height(3)]} />
                <LinearProgressIndicator
                  progress={progress}
                  color={color}
                  trackColor="#27272a"
                  modifiers={[fillMaxWidth(), height(4)]}
                />
                {idx < items.length - 1 ? <Spacer modifiers={[height(6)]} /> : null}
              </Column>
            );
          })}
        </Column>
      )}

      <Spacer modifiers={[height(6)]} />

      <Text color="#71717a" maxLines={1} style={{ fontSize: 9 }}>
        {`Updated ${props.updatedAtLabel}`}
      </Text>
    </Column>
  );
};

export const MaintenanceWidget = createWidget(
  'MaintenanceWidget',
  MaintenanceWidgetLayout,
);
