import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { computeMaintenanceStatus } from '../domain/voge-cu525-presets.js';
import type { UpdateMaintenanceItemInput } from '../maintenance.schemas.js';

@Injectable()
export class UpdateMaintenanceItemUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, itemId: number, input: UpdateMaintenanceItemInput) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!existing) throw new NotFoundException('Maintenance item not found');

    const [updated] = await this.db
      .update(maintenanceItems)
      .set({
        name: input.name ?? existing.name,
        category: input.category ?? existing.category,
        intervalKm: input.intervalKm !== undefined ? input.intervalKm : existing.intervalKm,
        intervalMonths:
          input.intervalMonths !== undefined ? input.intervalMonths : existing.intervalMonths,
        warnBeforeKm: input.warnBeforeKm ?? existing.warnBeforeKm,
        warnBeforeDays: input.warnBeforeDays ?? existing.warnBeforeDays,
        lastServiceKm:
          input.lastServiceKm !== undefined ? input.lastServiceKm : existing.lastServiceKm,
        lastServiceAt:
          input.lastServiceAt !== undefined
            ? input.lastServiceAt
              ? new Date(input.lastServiceAt)
              : null
            : existing.lastServiceAt,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        enabled: input.enabled ?? existing.enabled,
        alertState:
          input.lastServiceKm !== undefined ||
          input.lastServiceAt !== undefined ||
          input.intervalKm !== undefined ||
          input.intervalMonths !== undefined
            ? 'ok'
            : existing.alertState,
        updatedAt: new Date(),
      })
      .where(eq(maintenanceItems.id, itemId))
      .returning();

    return {
      ...updated,
      ...computeMaintenanceStatus(updated, device.odometerKm),
    };
  }
}
