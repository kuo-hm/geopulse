import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { fuelLogs } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

@Injectable()
export class ListFuelLogsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, limit = 50, from?: Date, to?: Date) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const items = await this.db
      .select()
      .from(fuelLogs)
      .where(
        and(
          eq(fuelLogs.deviceId, deviceId),
          from ? gte(fuelLogs.recordedAt, from) : undefined,
          to ? lte(fuelLogs.recordedAt, to) : undefined,
        ),
      )
      .orderBy(desc(fuelLogs.recordedAt), desc(fuelLogs.id))
      .limit(limit);

    let totalLitersAdded = 0;
    let totalCost = 0;
    let refillCount = 0;
    let priceSum = 0;
    let priceCount = 0;

    for (const item of items) {
      if (item.litersAdded > 0) {
        totalLitersAdded += item.litersAdded;
        refillCount += 1;
      }
      if (item.totalCost != null && item.totalCost > 0) {
        totalCost += item.totalCost;
      }
      if (item.pricePerLiter != null && item.pricePerLiter > 0) {
        priceSum += item.pricePerLiter;
        priceCount += 1;
      }
    }

    const avgPricePerLiter =
      totalLitersAdded > 0 && totalCost > 0
        ? round2(totalCost / totalLitersAdded)
        : priceCount > 0
          ? round2(priceSum / priceCount)
          : null;

    return {
      items,
      summary: {
        totalLitersAdded: round2(totalLitersAdded),
        totalCost: round2(totalCost),
        avgPricePerLiter,
        refillCount,
        lastRefillAt: items[0]?.recordedAt ?? null,
      },
    };
  }
}
