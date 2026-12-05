import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, gte, lte } from 'drizzle-orm';
import { sanitizePositionTrack } from '../../../common/geo.js';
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
          eq(positions.gpsValid, true),
          gte(positions.recordedAt, from),
          lte(positions.recordedAt, to),
          after ? gt(positions.id, after) : undefined,
        ),
      )
      .orderBy(asc(positions.recordedAt), asc(positions.id))
      .limit(limit + 1);

    const pageRows = rows.slice(0, limit);
    return {
      items: sanitizePositionTrack(pageRows),
      nextCursor: rows.length > limit ? pageRows[pageRows.length - 1].id : null,
    };
  }
}
