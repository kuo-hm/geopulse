import { describe, expect, it } from 'vitest';
import { closeRing, haversineKm, haversineMeters, pointInPolygon } from './geo.js';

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
});
