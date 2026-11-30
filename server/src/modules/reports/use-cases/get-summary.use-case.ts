import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gte, lte } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { alerts } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import type { DeviceReportSummary } from '../domain/summary-csv.js';
import { round2, segmentStops, segmentTrips } from '../domain/trip-segmentation.js';
import { PositionsRangeQuery } from '../positions-range.query.js';

@Injectable()
export class GetSummaryUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly rangeQuery: PositionsRangeQuery,
  ) {}

  async execute(deviceId: number, from: Date, to: Date): Promise<DeviceReportSummary> {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'view');
    const pts = await this.rangeQuery.loadRange(deviceId, from, to);
    const trips = segmentTrips(
      pts,
      device.fuelLPer100Km,
      device.fuelPricePerLiter,
      device.fuelProfile,
      device.riderCargoKg,
    );
    const stops = segmentStops(pts);

    const deviceAlerts = await this.db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.deviceId, deviceId),
          gte(alerts.recordedAt, from),
          lte(alerts.recordedAt, to),
        ),
      );

    const totalDistanceKm = round2(trips.reduce((acc, t) => acc + t.distanceKm, 0));
    const totalDriveMin = round2(trips.reduce((acc, t) => acc + t.durationMin, 0));
    const totalStopMin = round2(stops.reduce((acc, s) => acc + s.durationMin, 0));
    const maxSpeedKmh = pts.reduce((m, p) => Math.max(m, p.speedKmh), 0);
    const estimatedFuelL = round2(trips.reduce((acc, t) => acc + t.estimatedFuelL, 0));
    const estimatedFuelCost = round2(estimatedFuelL * device.fuelPricePerLiter);

    const alarmCounts: Record<string, number> = {};
    for (const a of deviceAlerts) {
      alarmCounts[a.type] = (alarmCounts[a.type] ?? 0) + 1;
    }

    return {
      deviceId,
      deviceName: device.name,
      imei: device.imei,
      from,
      to,
      totalDistanceKm,
      tripCount: trips.length,
      stopCount: stops.length,
      totalDriveMin,
      totalStopMin,
      maxSpeedKmh: round2(maxSpeedKmh),
      estimatedFuelL,
      estimatedFuelCost,
      overspeedCount: alarmCounts['overspeed'] ?? 0,
      alarmCounts,
    };
  }
}
