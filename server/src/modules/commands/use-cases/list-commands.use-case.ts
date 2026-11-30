import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class ListCommandsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, limit = 50, after?: number) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const rows = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), after ? lt(commands.id, after) : undefined))
      .orderBy(desc(commands.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
