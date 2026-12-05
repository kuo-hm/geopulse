import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { sanitizePositionTrack } from '../../../common/geo.js';
import type { Database } from '../../../db/database.js';
import { positions, type Position } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

export interface PositionBatchRangeInput {
  id: string;
  from: Date;
  to: Date;
}

export interface PositionBatchTrack {
  id: string;
  from: string;
  to: string;
  items: Position[];
}

@Injectable()
export class GetPositionsBatchUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(
    deviceId: number,
    ranges: PositionBatchRangeInput[],
    limitPerRange = 1000,
  ): Promise<{ deviceId: number; tracks: PositionBatchTrack[] }> {
    await this.deviceAccess.findAccessible(deviceId, 'view');

    if (ranges.length === 0) {
      return { deviceId, tracks: [] };
    }

    let minFrom = ranges[0].from;
    let maxTo = ranges[0].to;
    for (const r of ranges) {
      if (r.from.getTime() < minFrom.getTime()) minFrom = r.from;
      if (r.to.getTime() > maxTo.getTime()) maxTo = r.to;
    }

    const rows = await this.db
      .select()
      .from(positions)
      .where(
        and(
          eq(positions.deviceId, deviceId),
          eq(positions.gpsValid, true),
          gte(positions.recordedAt, minFrom),
          lte(positions.recordedAt, maxTo),
        ),
      )
      .orderBy(asc(positions.recordedAt), asc(positions.id));

    const tracks: PositionBatchTrack[] = ranges.map((range) => {
      const fromMs = range.from.getTime();
      const toMs = range.to.getTime();
      const inRange = rows.filter((row) => {
        const t = row.recordedAt.getTime();
        return t >= fromMs && t <= toMs;
      });
      const sanitized = sanitizePositionTrack(inRange).slice(0, limitPerRange);
      return {
        id: range.id,
        from: range.from.toISOString(),
        to: range.to.toISOString(),
        items: sanitized,
      };
    });

    return { deviceId, tracks };
  }
}
