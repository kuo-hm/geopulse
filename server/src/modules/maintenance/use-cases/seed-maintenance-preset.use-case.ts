import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { VOGE_CU525_PRESETS } from '../domain/voge-cu525-presets.js';
import type { SeedMaintenancePresetInput } from '../maintenance.schemas.js';
import { ListMaintenanceItemsUseCase } from './list-maintenance-items.use-case.js';

@Injectable()
export class SeedMaintenancePresetUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly listMaintenanceItems: ListMaintenanceItemsUseCase,
  ) {}

  async execute(deviceId: number, input: SeedMaintenancePresetInput) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const templates = VOGE_CU525_PRESETS[input.profile];

    const existing = await this.db
      .select()
      .from(maintenanceItems)
      .where(eq(maintenanceItems.deviceId, deviceId));
    const existingKeys = new Set(existing.map((e) => e.key));

    const isChain = input.profile === 'voge_cu525_chain';
    const oppositeKeys = isChain
      ? ['drive_belt', 'drive_belt_replace']
      : ['drive_chain_lube', 'drive_chain_replace'];

    for (const oppKey of oppositeKeys) {
      const opp = existing.find((e) => e.key === oppKey);
      if (opp && opp.enabled) {
        await this.db
          .update(maintenanceItems)
          .set({ enabled: false, updatedAt: new Date() })
          .where(eq(maintenanceItems.id, opp.id));
      }
    }

    for (const tpl of templates) {
      const match = existing.find((e) => e.key === tpl.key);
      if (match && !match.enabled) {
        await this.db
          .update(maintenanceItems)
          .set({ enabled: true, updatedAt: new Date() })
          .where(eq(maintenanceItems.id, match.id));
      }
    }

    const toInsert = templates.filter((tpl) => !existingKeys.has(tpl.key));
    if (toInsert.length > 0) {
      await this.db.insert(maintenanceItems).values(
        toInsert.map((tpl) => ({
          deviceId: device.id,
          key: tpl.key,
          name: tpl.name,
          category: tpl.category,
          intervalKm: tpl.intervalKm,
          intervalMonths: tpl.intervalMonths,
          warnBeforeKm: tpl.warnBeforeKm,
          warnBeforeDays: tpl.warnBeforeDays,
          notes: tpl.notes,
        })),
      );
    }

    return this.listMaintenanceItems.execute(deviceId);
  }
}
