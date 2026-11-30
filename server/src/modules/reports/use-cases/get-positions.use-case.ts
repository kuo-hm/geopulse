import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, gte, lte } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { positions } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class GetPositionsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, from: Date, to: Date, limit = 500, after?: number) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const rows = await this.db
      .select()
      .from(positions)
      .where(
        and(
          eq(positions.deviceId, deviceId),
          gte(positions.recordedAt, from),
          lte(positions.recordedAt, to),
          after ? gt(positions.id, after) : undefined,
        ),
      )
      .orderBy(asc(positions.recordedAt), asc(positions.id))
      .limit(limit + 1);

    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
