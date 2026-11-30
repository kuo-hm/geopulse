import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class DeleteMaintenanceItemUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, itemId: number): Promise<void> {
    await this.deviceAccess.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!existing) throw new NotFoundException('Maintenance item not found');

    await this.db.delete(maintenanceItems).where(eq(maintenanceItems.id, itemId));
  }
}
