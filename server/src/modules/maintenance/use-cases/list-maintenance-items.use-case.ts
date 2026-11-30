import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { enrichAndSortMaintenanceItems } from '../domain/maintenance-sorting.js';

@Injectable()
export class ListMaintenanceItemsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'view');
    const rawItems = await this.db
      .select()
      .from(maintenanceItems)
      .where(eq(maintenanceItems.deviceId, deviceId));

    const items = enrichAndSortMaintenanceItems(rawItems, device.odometerKm);
    const enabledItems = items.filter((i) => i.enabled);

    return {
      deviceId: device.id,
      odometerKm: Number(device.odometerKm.toFixed(1)),
      overdueCount: enabledItems.filter((i) => i.status === 'overdue').length,
      dueSoonCount: enabledItems.filter((i) => i.status === 'due_soon').length,
      okCount: enabledItems.filter((i) => i.status === 'ok').length,
      unconfiguredCount: enabledItems.filter((i) => i.status === 'unconfigured').length,
      items,
    };
  }
}
