import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { fuelLogs } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class ListFuelLogsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, limit = 30) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const items = await this.db
      .select()
      .from(fuelLogs)
      .where(eq(fuelLogs.deviceId, deviceId))
      .orderBy(desc(fuelLogs.recordedAt), desc(fuelLogs.id))
      .limit(limit);
    return { items };
  }
}
