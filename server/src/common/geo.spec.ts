import { describe, expect, it } from 'vitest';
import {
  closeRing,
  haversineKm,
  haversineMeters,
  isRealisticJump,
  isValidCoordinate,
  pointInPolygon,
  sanitizePositionTrack,
} from './geo.js';

describe('common/geo', () => {
  it('computes haversine distance in km and meters', () => {
    const km = haversineKm(33.5731, -7.5898, 33.5831, -7.5898);
    expect(km).toBeGreaterThan(1.0);
    expect(km).toBeLessThan(1.2);
    expect(haversineMeters(33.5731, -7.5898, 33.5831, -7.5898)).toBeCloseTo(km * 1000, 5);
  });

  it('closes open polygon rings and preserves closed ones', () => {
    const open: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    const closed = closeRing(open);
    expect(closed).toHaveLength(4);
    expect(closed[3]).toEqual([0, 0]);
    expect(closeRing(closed)).toBe(closed);
  });

  it('evaluates point-in-polygon accurately', () => {
    const square = closeRing([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]);
    expect(pointInPolygon(5, 5, square)).toBe(true);
    expect(pointInPolygon(15, 5, square)).toBe(false);
  });

  it('rejects Null Island and unreal GPS jumps in track sanitization', () => {
    expect(isValidCoordinate(0, 0)).toBe(false);
    expect(isValidCoordinate(33.91, -6.92)).toBe(true);

    const t0 = new Date('2026-12-05T16:06:00Z');
    const t1 = new Date('2026-12-05T16:08:00Z');
    const t2 = new Date('2026-12-05T16:10:00Z');
    expect(
      isRealisticJump(
        { lat: 33.91, lon: -6.92, recordedAt: t0 },
        { lat: 0, lon: 0, recordedAt: t1 },
      ),
    ).toBe(false);

    const cleaned = sanitizePositionTrack([
      { lat: 33.91, lon: -6.92, recordedAt: t0, gpsValid: true },
      { lat: 0, lon: 0, recordedAt: t1, gpsValid: true },
      { lat: 48.8566, lon: 2.3522, recordedAt: t1, gpsValid: true },
      { lat: 33.92, lon: -6.91, recordedAt: t2, gpsValid: true },
    ]);
    expect(cleaned).toHaveLength(2);
    expect(cleaned[0].lat).toBe(33.91);
    expect(cleaned[1].lat).toBe(33.92);
  });
});
