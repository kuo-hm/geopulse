import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, gte, lte } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { alerts, positions, type Position } from '../../db/schema.js';
import { DevicesService } from '../devices/devices.service.js';
import { computeSegmentFuelL, type FuelProfileKey } from './fuel-model.js';

export interface TripSegment {
  startTime: Date;
  endTime: Date;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  durationMin: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  pointCount: number;
}

export interface StopSegment {
  lat: number;
  lon: number;
  arrivalTime: Date;
  departureTime: Date;
  durationMin: number;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly devicesService: DevicesService,
  ) {}

  async getPositions(deviceId: number, from: Date, to: Date, limit = 500, after?: number) {
    await this.devicesService.findAccessible(deviceId, 'view');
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

  async getTrips(deviceId: number, from: Date, to: Date) {
    const { device } = await this.devicesService.findAccessible(deviceId, 'view');
    const pts = await this.loadRange(deviceId, from, to);
    const trips = segmentTrips(
      pts,
      device.fuelLPer100Km,
      device.fuelPricePerLiter,
      device.fuelProfile,
      device.riderCargoKg,
    );
    return { deviceId, from, to, tripCount: trips.length, trips };
  }

  async getStops(deviceId: number, from: Date, to: Date) {
    await this.devicesService.findAccessible(deviceId, 'view');
    const pts = await this.loadRange(deviceId, from, to);
    const stops = segmentStops(pts);
    return { deviceId, from, to, stopCount: stops.length, stops };
  }

  async getSummary(deviceId: number, from: Date, to: Date) {
    const { device } = await this.devicesService.findAccessible(deviceId, 'view');
    const pts = await this.loadRange(deviceId, from, to);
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
      .where(and(eq(alerts.deviceId, deviceId), gte(alerts.recordedAt, from), lte(alerts.recordedAt, to)));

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

  summaryToCsv(summary: Awaited<ReturnType<ReportsService['getSummary']>>): string {
    const headers = [
      'deviceId',
      'deviceName',
      'imei',
      'from',
      'to',
      'totalDistanceKm',
      'tripCount',
      'stopCount',
      'totalDriveMin',
      'totalStopMin',
      'maxSpeedKmh',
      'estimatedFuelL',
      'estimatedFuelCost',
      'overspeedCount',
    ];
    const values = [
      summary.deviceId,
      `"${summary.deviceName.replace(/"/g, '""')}"`,
      summary.imei,
      summary.from.toISOString(),
      summary.to.toISOString(),
      summary.totalDistanceKm,
      summary.tripCount,
      summary.stopCount,
      summary.totalDriveMin,
      summary.totalStopMin,
      summary.maxSpeedKmh,
      summary.estimatedFuelL,
      summary.estimatedFuelCost,
      summary.overspeedCount,
    ];
    return `${headers.join(',')}\n${values.join(',')}\n`;
  }

  private loadRange(deviceId: number, from: Date, to: Date): Promise<Position[]> {
    return this.db
      .select()
      .from(positions)
      .where(and(eq(positions.deviceId, deviceId), gte(positions.recordedAt, from), lte(positions.recordedAt, to)))
      .orderBy(asc(positions.recordedAt), asc(positions.id));
  }
}

export function segmentTrips(
  pts: Position[],
  fuelLPer100Km: number,
  fuelPricePerLiter: number,
  fuelProfile?: FuelProfileKey | null,
  riderCargoKg?: number | null,
): TripSegment[] {
  if (pts.length < 2) return [];
  const trips: TripSegment[] = [];
  let current: Position[] = [];
  let lastMovingAt: Date | null = null;

  for (const pt of pts) {
    const moving = pt.speedKmh >= 2 || pt.accOn;
    if (moving) {
      if (current.length === 0) current.push(pt);
      else current.push(pt);
      lastMovingAt = pt.recordedAt;
    } else if (current.length > 0 && lastMovingAt) {
      const gapMin = (pt.recordedAt.getTime() - lastMovingAt.getTime()) / 60000;
      if (gapMin >= 3) {
        const trip = finalizeTrip(current, fuelLPer100Km, fuelPricePerLiter, fuelProfile, riderCargoKg);
        if (trip) trips.push(trip);
        current = [];
        lastMovingAt = null;
      } else {
        current.push(pt);
      }
    }
  }
  if (current.length >= 2) {
    const trip = finalizeTrip(current, fuelLPer100Km, fuelPricePerLiter, fuelProfile, riderCargoKg);
    if (trip) trips.push(trip);
  }
  return trips;
}

function finalizeTrip(
  pts: Position[],
  fuelLPer100Km: number,
  fuelPricePerLiter: number,
  fuelProfile?: FuelProfileKey | null,
  riderCargoKg?: number | null,
): TripSegment | null {
  if (pts.length < 2) return null;
  let distKm = 0;
  let maxSpeed = 0;
  let speedSum = 0;
  let totalFuelL = 0;

  for (let i = 0; i < pts.length; i++) {
    maxSpeed = Math.max(maxSpeed, pts[i].speedKmh);
    speedSum += pts[i].speedKmh;
    if (i > 0) {
      const segDist = haversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
      distKm += segDist;
      totalFuelL += computeSegmentFuelL(
        pts[i - 1],
        pts[i],
        { baseLPer100Km: fuelLPer100Km, fuelProfile, riderCargoKg },
        segDist,
      );
    }
  }

  const first = pts[0];
  const last = pts[pts.length - 1];
  const durationMin = Math.max(0, (last.recordedAt.getTime() - first.recordedAt.getTime()) / 60000);
  const roundedDist = round2(distKm);
  const fuelL = round2(totalFuelL);
  const fuelCost = round2(fuelL * fuelPricePerLiter);

  return {
    startTime: first.recordedAt,
    endTime: last.recordedAt,
    startLat: first.lat,
    startLon: first.lon,
    endLat: last.lat,
    endLon: last.lon,
    durationMin: round2(durationMin),
    distanceKm: roundedDist,
    maxSpeedKmh: round2(maxSpeed),
    avgSpeedKmh: round2(speedSum / pts.length),
    estimatedFuelL: fuelL,
    estimatedFuelCost: fuelCost,
    pointCount: pts.length,
  };
}

export function segmentStops(pts: Position[]): StopSegment[] {
  const stops: StopSegment[] = [];
  let stopStart: Position | null = null;
  let stopEnd: Position | null = null;

  for (const pt of pts) {
    const parked = pt.speedKmh < 2;
    if (parked) {
      if (!stopStart) stopStart = pt;
      stopEnd = pt;
    } else if (stopStart && stopEnd) {
      const durationMin = (stopEnd.recordedAt.getTime() - stopStart.recordedAt.getTime()) / 60000;
      if (durationMin >= 3) {
        stops.push({
          lat: stopStart.lat,
          lon: stopStart.lon,
          arrivalTime: stopStart.recordedAt,
          departureTime: stopEnd.recordedAt,
          durationMin: round2(durationMin),
        });
      }
      stopStart = null;
      stopEnd = null;
    }
  }
  if (stopStart && stopEnd) {
    const durationMin = (stopEnd.recordedAt.getTime() - stopStart.recordedAt.getTime()) / 60000;
    if (durationMin >= 3) {
      stops.push({
        lat: stopStart.lat,
        lon: stopStart.lon,
        arrivalTime: stopStart.recordedAt,
        departureTime: stopEnd.recordedAt,
        durationMin: round2(durationMin),
      });
    }
  }
  return stops;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
