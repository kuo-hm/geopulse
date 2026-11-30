import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems, maintenanceLogs } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { computeMaintenanceStatus } from '../domain/voge-cu525-presets.js';
import type { LogMaintenanceServiceInput } from '../maintenance.schemas.js';

@Injectable()
export class LogMaintenanceServiceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, itemId: number, input: LogMaintenanceServiceInput) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const [item] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!item) throw new NotFoundException('Maintenance item not found');

    const serviceAt = input.serviceAt ? new Date(input.serviceAt) : new Date();
    const serviceKm = Number(input.serviceKm.toFixed(1));

    const [log] = await this.db
      .insert(maintenanceLogs)
      .values({
        itemId: item.id,
        deviceId: device.id,
        serviceKm,
        serviceAt,
        cost: input.cost ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    const shouldAdvanceLast =
      item.lastServiceKm == null ||
      serviceKm >= item.lastServiceKm ||
      (item.lastServiceAt != null &&
        serviceAt.getTime() >= new Date(item.lastServiceAt).getTime());

    const [updated] = shouldAdvanceLast
      ? await this.db
          .update(maintenanceItems)
          .set({
            lastServiceKm: serviceKm,
            lastServiceAt: serviceAt,
            alertState: 'ok',
            updatedAt: new Date(),
          })
          .where(eq(maintenanceItems.id, item.id))
          .returning()
      : [item];

    return {
      log,
      item: {
        ...updated,
        ...computeMaintenanceStatus(updated, device.odometerKm),
      },
    };
  }
}
