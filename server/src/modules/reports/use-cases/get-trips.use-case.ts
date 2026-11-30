import { Injectable } from '@nestjs/common';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { segmentTrips } from '../domain/trip-segmentation.js';
import { PositionsRangeQuery } from '../positions-range.query.js';

@Injectable()
export class GetTripsUseCase {
  constructor(
    private readonly deviceAccess: DeviceAccessService,
    private readonly rangeQuery: PositionsRangeQuery,
  ) {}

  async execute(deviceId: number, from: Date, to: Date) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'view');
    const pts = await this.rangeQuery.loadRange(deviceId, from, to);
    const trips = segmentTrips(
      pts,
      device.fuelLPer100Km,
      device.fuelPricePerLiter,
      device.fuelProfile,
      device.riderCargoKg,
    );
    return { deviceId, from, to, tripCount: trips.length, trips };
  }
}
