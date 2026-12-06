import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { fuelLogs } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class DeleteFuelLogUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, logId: number) {
    await this.deviceAccess.findAccessible(deviceId, 'control');
    const [deleted] = await this.db
      .delete(fuelLogs)
      .where(and(eq(fuelLogs.id, logId), eq(fuelLogs.deviceId, deviceId)))
      .returning({ id: fuelLogs.id });

    if (!deleted) {
      throw new NotFoundException('Fuel log not found');
    }

    return { deleted: true, id: deleted.id };
  }
}
