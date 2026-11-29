export interface VehicleTelemetryWidgetProps {
  deviceId: number;
  deviceName: string;
  plateNumber: string;
  statusLabel: 'ONLINE' | 'MOVING' | 'IDLE' | 'OFFLINE' | 'IMMOBILIZED';
  speedKmh: number;
  fuelPct: number;
  fuelRemainingL: number | null;
  fuelTankCapacityL: number;
  rangeKm: number | null;
  lowFuelState: 'ok' | 'low' | 'critical';
  batteryPct: number;
  bikePowerLabel: string;
  bikePowerCut: boolean;
  accOn: boolean;
  presetLabel: string;
  odometerKm: number;
  lastSeen: string;
  armed: boolean;
}

export interface QuickControlsWidgetProps {
  deviceId: number;
  deviceName: string;
  armed: boolean;
  immobilized: boolean;
  online: boolean;
  summaryLine: string;
}

export interface FleetAlertsWidgetProps {
  onlineCount: number;
  offlineCount: number;
  alertCount: number;
  latestAlertTitle: string;
  latestAlertTime: string;
}

export interface MaintenanceWidgetItem {
  name: string;
  rightLabel: string;
  progressPct: number;
  status: 'unconfigured' | 'ok' | 'due_soon' | 'overdue';
}

export interface MaintenanceWidgetProps {
  deviceId: number;
  deviceName: string;
  odometerKm: number;
  overdueCount: number;
  dueSoonCount: number;
  items: MaintenanceWidgetItem[];
  updatedAtLabel: string;
}
