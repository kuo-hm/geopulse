export interface VehicleTelemetryWidgetProps {
  deviceId: number;
  deviceName: string;
  plateNumber: string;
  statusLabel: 'ONLINE' | 'MOVING' | 'IDLE' | 'OFFLINE' | 'IMMOBILIZED';
  speedKmh: number;
  fuelPct: number;
  batteryPct: number;
  lastSeen: string;
  armed: boolean;
}

export interface QuickControlsWidgetProps {
  deviceId: number;
  deviceName: string;
  armed: boolean;
  immobilized: boolean;
  online: boolean;
}

export interface FleetAlertsWidgetProps {
  onlineCount: number;
  offlineCount: number;
  alertCount: number;
  latestAlertTitle: string;
  latestAlertTime: string;
}
