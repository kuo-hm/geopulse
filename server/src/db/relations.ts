import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

export const relations = defineRelations(schema, (r) => ({
  users: {
    devices: r.many.devices(),
    pushTokens: r.many.pushTokens(),
    geofences: r.many.geofences(),
  },
  pushTokens: {
    user: r.one.users({ from: r.pushTokens.userId, to: r.users.id }),
  },
  devices: {
    owner: r.one.users({ from: r.devices.ownerId, to: r.users.id }),
    positions: r.many.positions(),
    shares: r.many.deviceShares(),
    alerts: r.many.alerts(),
    commands: r.many.commands(),
    maintenanceItems: r.many.maintenanceItems(),
    maintenanceLogs: r.many.maintenanceLogs(),
  },
  maintenanceItems: {
    device: r.one.devices({ from: r.maintenanceItems.deviceId, to: r.devices.id }),
    logs: r.many.maintenanceLogs(),
  },
  maintenanceLogs: {
    item: r.one.maintenanceItems({ from: r.maintenanceLogs.itemId, to: r.maintenanceItems.id }),
    device: r.one.devices({ from: r.maintenanceLogs.deviceId, to: r.devices.id }),
  },
  deviceShares: {
    device: r.one.devices({ from: r.deviceShares.deviceId, to: r.devices.id }),
  },
  positions: {
    device: r.one.devices({ from: r.positions.deviceId, to: r.devices.id }),
  },
  geofences: {
    user: r.one.users({ from: r.geofences.userId, to: r.users.id }),
  },
  deviceGeofences: {
    device: r.one.devices({ from: r.deviceGeofences.deviceId, to: r.devices.id }),
    geofence: r.one.geofences({ from: r.deviceGeofences.geofenceId, to: r.geofences.id }),
  },
  alerts: {
    device: r.one.devices({ from: r.alerts.deviceId, to: r.devices.id }),
  },
  commands: {
    device: r.one.devices({ from: r.commands.deviceId, to: r.devices.id }),
  },
}));
