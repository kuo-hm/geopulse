import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { positions, type Position } from '../../db/schema.js';

@Injectable()
export class PositionsRangeQuery {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  loadRange(deviceId: number, from: Date, to: Date): Promise<Position[]> {
    return this.db
      .select()
      .from(positions)
      .where(
        and(
          eq(positions.deviceId, deviceId),
          gte(positions.recordedAt, from),
          lte(positions.recordedAt, to),
        ),
      )
      .orderBy(asc(positions.recordedAt), asc(positions.id));
  }
}
