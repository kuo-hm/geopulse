import { haversineKm, sanitizePositionTrack } from '../../../common/geo.js';
import type { Position } from '../../../db/schema.js';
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

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function segmentTrips(
  rawPts: Position[],
  fuelLPer100Km: number,
  fuelPricePerLiter: number,
  fuelProfile?: FuelProfileKey | null,
  riderCargoKg?: number | null,
): TripSegment[] {
  const pts = sanitizePositionTrack(rawPts);
  if (pts.length < 2) return [];
  const trips: TripSegment[] = [];
  let current: Position[] = [];
  let lastMovingAt: Date | null = null;

  for (const pt of pts) {
    const moving = pt.speedKmh >= 2 || pt.accOn;
    if (moving) {
      current.push(pt);
      lastMovingAt = pt.recordedAt;
    } else if (current.length > 0 && lastMovingAt) {
      const gapMin = (pt.recordedAt.getTime() - lastMovingAt.getTime()) / 60000;
      if (gapMin >= 3) {
        const trip = finalizeTrip(
          current,
          fuelLPer100Km,
          fuelPricePerLiter,
          fuelProfile,
          riderCargoKg,
        );
        if (trip) trips.push(trip);
        current = [];
        lastMovingAt = null;
      } else {
        current.push(pt);
      }
    }
  }
  if (current.length >= 2) {
    const trip = finalizeTrip(
      current,
      fuelLPer100Km,
      fuelPricePerLiter,
      fuelProfile,
      riderCargoKg,
    );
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
  const durationMin = Math.max(
    0,
    (last.recordedAt.getTime() - first.recordedAt.getTime()) / 60000,
  );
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

export function segmentStops(rawPts: Position[]): StopSegment[] {
  const pts = sanitizePositionTrack(rawPts);
  const stops: StopSegment[] = [];
  let stopStart: Position | null = null;
  let stopEnd: Position | null = null;

  for (const pt of pts) {
    const parked = pt.speedKmh < 2;
    if (parked) {
      if (!stopStart) stopStart = pt;
      stopEnd = pt;
    } else if (stopStart && stopEnd) {
      const durationMin =
        (stopEnd.recordedAt.getTime() - stopStart.recordedAt.getTime()) / 60000;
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
    const durationMin =
      (stopEnd.recordedAt.getTime() - stopStart.recordedAt.getTime()) / 60000;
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
