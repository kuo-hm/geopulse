import { describe, expect, it } from 'vitest';
import type { Position } from '../../db/schema.js';
import { haversineKm, segmentStops, segmentTrips } from './reports.service.js';

function makePos(id: number, lat: number, lon: number, speedKmh: number, minutesOffset: number, accOn = true): Position {
  return {
    id,
    deviceId: 1,
    lat,
    lon,
    speedKmh,
    course: 0,
    altitude: 0,
    gpsValid: true,
    accOn,
    fuelPct: null,
    rawPayload: 'test',
    recordedAt: new Date(Date.UTC(2026, 10, 27, 12, minutesOffset, 0)),
    createdAt: new Date(),
  };
}

describe('reports math', () => {
  it('computes haversine distance accurately', () => {
    const km = haversineKm(33.5731, -7.5898, 33.5831, -7.5898);
    expect(km).toBeGreaterThan(1.0);
    expect(km).toBeLessThan(1.2);
  });

  it('segments trips and computes estimated fuel & cost', () => {
    const pts = [
      makePos(1, 33.5731, -7.5898, 40, 0),
      makePos(2, 33.5831, -7.5898, 50, 2),
      makePos(3, 33.5931, -7.5898, 60, 4),
      makePos(4, 33.5931, -7.5898, 0, 5, false),
      makePos(5, 33.5931, -7.5898, 0, 10, false),
    ];

    const trips = segmentTrips(pts, 8.0, 1.5);
    expect(trips).toHaveLength(1);
    expect(trips[0].distanceKm).toBeGreaterThan(2.0);
    expect(trips[0].estimatedFuelL).toBeGreaterThan(0.15);
    expect(trips[0].estimatedFuelCost).toBeGreaterThan(0.2);

    const stops = segmentStops(pts);
    expect(stops).toHaveLength(1);
    expect(stops[0].durationMin).toBe(5);
  });
});
