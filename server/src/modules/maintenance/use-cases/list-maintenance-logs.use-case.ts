import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems, maintenanceLogs } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class ListMaintenanceLogsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, limit = 30) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const clamped = Math.max(1, Math.min(100, limit));
    return this.db
      .select({
        id: maintenanceLogs.id,
        itemId: maintenanceLogs.itemId,
        deviceId: maintenanceLogs.deviceId,
        itemName: maintenanceItems.name,
        category: maintenanceItems.category,
        serviceKm: maintenanceLogs.serviceKm,
        serviceAt: maintenanceLogs.serviceAt,
        cost: maintenanceLogs.cost,
        notes: maintenanceLogs.notes,
        createdAt: maintenanceLogs.createdAt,
      })
      .from(maintenanceLogs)
      .innerJoin(maintenanceItems, eq(maintenanceLogs.itemId, maintenanceItems.id))
      .where(eq(maintenanceLogs.deviceId, deviceId))
      .orderBy(desc(maintenanceLogs.serviceAt), desc(maintenanceLogs.id))
      .limit(clamped);
  }
}
