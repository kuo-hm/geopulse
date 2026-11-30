import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../../db/database.js';
import { maintenanceItems } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { computeMaintenanceStatus } from '../domain/voge-cu525-presets.js';
import type { CreateMaintenanceItemInput } from '../maintenance.schemas.js';

@Injectable()
export class CreateMaintenanceItemUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, input: CreateMaintenanceItemInput) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    if (input.intervalKm == null && input.intervalMonths == null) {
      throw new BadRequestException('Provide at least intervalKm or intervalMonths');
    }

    const slug =
      input.key ??
      `custom_${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 40)}_${Date.now().toString(36)}`;

    const [created] = await this.db
      .insert(maintenanceItems)
      .values({
        deviceId: device.id,
        key: slug,
        name: input.name,
        category: input.category,
        intervalKm: input.intervalKm ?? null,
        intervalMonths: input.intervalMonths ?? null,
        warnBeforeKm: input.warnBeforeKm,
        warnBeforeDays: input.warnBeforeDays,
        lastServiceKm: input.lastServiceKm ?? null,
        lastServiceAt: input.lastServiceAt ? new Date(input.lastServiceAt) : null,
        notes: input.notes ?? null,
        enabled: input.enabled,
      })
      .returning();

    return {
      ...created,
      ...computeMaintenanceStatus(created, device.odometerKm),
    };
  }
}
