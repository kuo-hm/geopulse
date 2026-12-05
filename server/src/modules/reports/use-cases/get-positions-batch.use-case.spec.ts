import { describe, expect, it, vi } from 'vitest';
import type { Position } from '../../../db/schema.js';
import { GetPositionsBatchUseCase } from './get-positions-batch.use-case.js';

function makePos(
  id: number,
  lat: number,
  lon: number,
  recordedAt: string,
  gpsValid = true,
): Position {
  return {
    id,
    deviceId: 1,
    lat,
    lon,
    speedKmh: 35,
    course: 0,
    altitude: 0,
    gpsValid,
    accOn: true,
    fuelPct: null,
    rawPayload: 'test',
    recordedAt: new Date(recordedAt),
    createdAt: new Date(recordedAt),
  };
}

describe('GetPositionsBatchUseCase', () => {
  it('partitions rows into multiple ranges and sanitizes invalid GPS spikes', async () => {
    const rows: Position[] = [
      makePos(1, 33.91, -6.92, '2026-12-05T10:00:00Z'),
      makePos(2, 0, 0, '2026-12-05T10:02:00Z'), // Null Island spike
      makePos(3, 33.92, -6.91, '2026-12-05T10:04:00Z'),
      makePos(4, 33.95, -6.88, '2026-12-05T14:00:00Z'),
      makePos(5, 48.8566, 2.3522, '2026-12-05T14:02:00Z'), // teleportation spike
      makePos(6, 33.96, -6.87, '2026-12-05T14:04:00Z'),
    ];

    const dbMock = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(rows),
          }),
        }),
      }),
    };

    const deviceAccessMock = {
      findAccessible: vi.fn().mockResolvedValue({ device: { id: 1 } }),
    };

    const useCase = new GetPositionsBatchUseCase(
      dbMock as never,
      deviceAccessMock as never,
    );

    const res = await useCase.execute(1, [
      {
        id: 'trip-a',
        from: new Date('2026-12-05T10:00:00Z'),
        to: new Date('2026-12-05T10:05:00Z'),
      },
      {
        id: 'trip-b',
        from: new Date('2026-12-05T14:00:00Z'),
        to: new Date('2026-12-05T14:05:00Z'),
      },
    ]);

    expect(deviceAccessMock.findAccessible).toHaveBeenCalledWith(1, 'view');
    expect(res.tracks).toHaveLength(2);
    expect(res.tracks[0].id).toBe('trip-a');
    expect(res.tracks[0].items.map((p) => p.id)).toEqual([1, 3]);
    expect(res.tracks[1].id).toBe('trip-b');
    expect(res.tracks[1].items.map((p) => p.id)).toEqual([4, 6]);
  });
});
