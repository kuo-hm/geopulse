import { Injectable } from '@nestjs/common';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { segmentStops } from '../domain/trip-segmentation.js';
import { PositionsRangeQuery } from '../positions-range.query.js';

@Injectable()
export class GetStopsUseCase {
  constructor(
    private readonly deviceAccess: DeviceAccessService,
    private readonly rangeQuery: PositionsRangeQuery,
  ) {}

  async execute(deviceId: number, from: Date, to: Date) {
    await this.deviceAccess.findAccessible(deviceId, 'view');
    const pts = await this.rangeQuery.loadRange(deviceId, from, to);
    const stops = segmentStops(pts);
    return { deviceId, from, to, stopCount: stops.length, stops };
  }
}
