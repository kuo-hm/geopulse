import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { sanitizePositionTrack } from '../../common/geo.js';
import type { Database } from '../../db/database.js';
import { positions, type Position } from '../../db/schema.js';

@Injectable()
export class PositionsRangeQuery {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async loadRange(deviceId: number, from: Date, to: Date): Promise<Position[]> {
    const rows = await this.db
      .select()
      .from(positions)
      .where(
        and(
          eq(positions.deviceId, deviceId),
          eq(positions.gpsValid, true),
          gte(positions.recordedAt, from),
          lte(positions.recordedAt, to),
        ),
      )
      .orderBy(asc(positions.recordedAt), asc(positions.id));
    return sanitizePositionTrack(rows);
  }
}
