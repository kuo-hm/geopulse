import { requireOptionalNativeModule } from 'expo-modules-core';
import type { ApiAlert } from '../lib/api';
import type { VehicleTelemetry } from '../store/TelemetryProvider';

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'No signal';
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  return `${hrs}h ago`;
}

export function isWidgetsNativeAvailable(): boolean {
  return Boolean(requireOptionalNativeModule('ExpoWidgets'));
}

export async function syncAllWidgets(
  devices: VehicleTelemetry[],
  activeDeviceId: number,
  alerts: ApiAlert[],
): Promise<void> {
  if (!isWidgetsNativeAvailable()) return;

  try {
    const { VehicleTelemetryWidget } = require('./VehicleTelemetryWidget') as typeof import('./VehicleTelemetryWidget');
    const { QuickControlsWidget } = require('./QuickControlsWidget') as typeof import('./QuickControlsWidget');
    const { FleetAlertsWidget } = require('./FleetAlertsWidget') as typeof import('./FleetAlertsWidget');

    const active = devices.find((d) => d.id === activeDeviceId) ?? devices[0];
    const unread = alerts.filter((a) => !a.acknowledgedAt);
    const onlineCount = devices.filter((d) => d.online).length;
    const offlineCount = Math.max(0, devices.length - onlineCount);

    if (active) {
      const statusLabel = active.immobilized
        ? 'IMMOBILIZED'
        : !active.online
          ? 'OFFLINE'
          : active.speedKmh > 2
            ? 'MOVING'
            : active.accOn
              ? 'IDLE'
              : 'ONLINE';

      const baseL100 = active.fuelLPer100Km ?? 4.2;
      const rangeKm =
        active.fuelRemainingL != null && baseL100 > 0
          ? Math.max(0, Math.round((active.fuelRemainingL / baseL100) * 100))
          : null;
      const bikePowerCut = active.externalPowerConnected === false;
      const bikePowerLabel =
        active.externalVoltageV != null
          ? `${active.externalVoltageV.toFixed(1)}V`
          : bikePowerCut
            ? '12V CUT'
            : '12V OK';
      const presetLabel = (active.activePreset ?? 'balanced').replace('_', ' ').toUpperCase();
      const lowFuelState = active.lowFuelAlertState ?? 'ok';

      VehicleTelemetryWidget.updateSnapshot({
        deviceId: active.id,
        deviceName: active.name,
        plateNumber: active.plateNumber || active.imei,
        statusLabel,
        speedKmh: active.speedKmh,
        fuelPct: active.fuelPct,
        fuelRemainingL: active.fuelRemainingL ?? null,
        fuelTankCapacityL: active.fuelTankCapacityL ?? 15,
        rangeKm,
        lowFuelState,
        batteryPct: active.batteryPct,
        bikePowerLabel,
        bikePowerCut,
        accOn: active.accOn,
        presetLabel,
        odometerKm: active.odometerKm ?? 0,
        lastSeen: formatRelativeTime(active.lastSeenAt),
        armed: active.armed,
      });

      const fuelBit =
        active.fuelRemainingL != null
          ? `${active.fuelRemainingL.toFixed(1)}L${rangeKm != null ? ` (~${rangeKm}km)` : ''}`
          : `${active.fuelPct}% fuel`;
      QuickControlsWidget.updateSnapshot({
        deviceId: active.id,
        deviceName: active.name,
        armed: active.armed,
        immobilized: active.immobilized,
        online: active.online,
        summaryLine: `${fuelBit} · ${bikePowerLabel} · ${active.online ? 'ONLINE' : 'OFFLINE'}`,
      });
    }

    const latest = unread[0] ?? alerts[0];
    FleetAlertsWidget.updateSnapshot({
      onlineCount,
      offlineCount,
      alertCount: unread.length,
      latestAlertTitle: latest ? latest.message : 'All systems nominal',
      latestAlertTime: latest ? formatRelativeTime(latest.createdAt) : 'Just now',
    });
  } catch {
    // Widget runtime unavailable
  }
}

export function subscribeWidgetInteractions(
  handler: (event: { source?: string; target?: string }) => void,
): () => void {
  const mod = requireOptionalNativeModule<{
    addListener?: (
      eventName: string,
      listener: (event: { source?: string; target?: string }) => void,
    ) => { remove?: () => void };
  }>('ExpoWidgets');
  if (!mod?.addListener) return () => undefined;

  const sub = mod.addListener('onExpoWidgetsUserInteraction', handler);
  return () => {
    sub?.remove?.();
  };
}
