export { API_BASE, ApiError } from './client';
export { alertsApi } from './endpoints/alerts';
export { authApi } from './endpoints/auth';
export { commandsApi } from './endpoints/commands';
export { devicesApi } from './endpoints/devices';
export { geofencesApi } from './endpoints/geofences';
export { maintenanceApi } from './endpoints/maintenance';
export { reportsApi } from './endpoints/reports';
export { shareApi } from './endpoints/share';
export * from './mappers';
export * from './queries';
export * from './types';

import { alertsApi } from './endpoints/alerts';
import { authApi } from './endpoints/auth';
import { commandsApi } from './endpoints/commands';
import { devicesApi } from './endpoints/devices';
import { geofencesApi } from './endpoints/geofences';
import { maintenanceApi } from './endpoints/maintenance';
import { reportsApi } from './endpoints/reports';
import { shareApi } from './endpoints/share';

/**
 * Imperative API facade for auth & action handlers.
 * Prefer React Query hooks (`useDevicesQuery`, `useMaintenanceQuery`, etc.) in UI components.
 */
export const api = {
  // Auth
  login: authApi.login,
  register: authApi.register,
  logout: authApi.logout,
  getGoogleAuthUrl: authApi.getGoogleAuthUrl,
  verifyEmail: authApi.verifyEmail,

  // Devices & Fuel
  listDevices: devicesApi.list,
  bindDevice: devicesApi.bind,
  updateDevice: devicesApi.update,
  deleteDevice: devicesApi.remove,
  logFuel: devicesApi.logFuel,
  listFuelLogs: devicesApi.listFuelLogs,

  // Commands
  sendCommand: commandsApi.send,
  applyPreset: commandsApi.applyPreset,
  listCommands: commandsApi.list,
  retryCommand: commandsApi.retry,
  cancelCommand: commandsApi.cancel,

  // Geofences
  listGeofences: geofencesApi.list,
  createGeofence: geofencesApi.create,
  updateGeofence: geofencesApi.update,
  deleteGeofence: geofencesApi.remove,

  // Alerts
  listAlerts: alertsApi.listUnacknowledged,
  ackAlert: alertsApi.acknowledge,

  // Reports, Trips & Positions
  getSummary: reportsApi.getSummary,
  getSummaryCsvUrl: reportsApi.getSummaryCsvUrl,
  getTrips: reportsApi.getTrips,
  getPositions: reportsApi.getPositions,
  getPositionsBatch: reportsApi.getPositionsBatch,

  // Maintenance
  getMaintenance: maintenanceApi.getSummary,
  seedMaintenancePreset: maintenanceApi.seedPreset,
  createMaintenanceItem: maintenanceApi.createItem,
  updateMaintenanceItem: maintenanceApi.updateItem,
  deleteMaintenanceItem: maintenanceApi.deleteItem,
  logMaintenanceService: maintenanceApi.logService,
  getMaintenanceLogs: maintenanceApi.listLogs,

  // Public Share
  getPublicShare: shareApi.getPublic,
};
