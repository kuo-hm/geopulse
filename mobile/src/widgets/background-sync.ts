import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { api } from '../lib/api';
import { getAccessToken, getStoredActiveDeviceId } from '../lib/auth-storage';
import { syncAllWidgets, syncMaintenanceWidget } from './widget-sync';

export const WIDGET_SYNC_TASK = 'GEOPULSE_WIDGET_SYNC';

TaskManager.defineTask(WIDGET_SYNC_TASK, async () => {
  try {
    const token = await getAccessToken();
    if (!token) return BackgroundTask.BackgroundTaskResult.Success;

    const [devices, alertsRes, storedActiveId] = await Promise.all([
      api.listDevices(),
      api.listAlerts(false, 20),
      getStoredActiveDeviceId(),
    ]);

    const mapped = devices.map((d) => ({
      id: d.id,
      imei: d.imei,
      name: d.name,
      plateNumber: d.plateNumber,
      vehicleType: d.vehicleType,
      online: d.status === 'online',
      motionState: d.motionState,
      lat: d.lastLat ?? 33.88355,
      lng: d.lastLon ?? -6.96633,
      speedKmh: Math.round(d.lastSpeedKmh ?? 0),
      heading: d.lastCourse ?? 0,
      batteryPct: d.batteryPct ?? 100,
      externalVoltageV: d.externalVoltageV ?? null,
      externalPowerConnected: d.externalPowerConnected ?? null,
      fuelPct: d.fuelPct ?? 0,
      fuelRemainingL: d.fuelRemainingL ?? null,
      fuelTankCapacityL: d.fuelTankCapacityL ?? 15,
      fuelLPer100Km: d.fuelLPer100Km ?? 4.2,
      lowFuelAlertState: d.lowFuelAlertState ?? 'ok',
      activePreset: d.activePreset ?? 'balanced',
      odometerKm: d.odometerKm ?? 0,
      accOn: Boolean(d.accOn),
      immobilized: Boolean(d.immobilized),
      armed: Boolean(d.armed),
      lastSeenAt: d.lastSeenAt,
      trail: [],
    }));

    const activeId =
      storedActiveId && mapped.some((d) => d.id === storedActiveId)
        ? storedActiveId
        : (mapped[0]?.id ?? 0);

    await syncAllWidgets(mapped, activeId, alertsRes.items);
    const activeDev = mapped.find((d) => d.id === activeId);
    if (activeDev) {
      try {
        const maint = await api.getMaintenance(activeDev.id);
        await syncMaintenanceWidget(activeDev.name, maint);
      } catch {
        // Ignore if server not yet migrated
      }
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerWidgetBackgroundSync(): Promise<void> {
  const registered = await TaskManager.isTaskRegisteredAsync(WIDGET_SYNC_TASK);
  if (!registered) {
    await BackgroundTask.registerTaskAsync(WIDGET_SYNC_TASK, {
      minimumInterval: 15,
    });
  }
}
