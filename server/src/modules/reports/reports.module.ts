import { Module } from '@nestjs/common';
import { DevicesModule } from '../devices/devices.module.js';
import { PositionsRangeQuery } from './positions-range.query.js';
import { ReportsController } from './reports.controller.js';
import { GetPositionsBatchUseCase } from './use-cases/get-positions-batch.use-case.js';
import { GetPositionsUseCase } from './use-cases/get-positions.use-case.js';
import { GetStopsUseCase } from './use-cases/get-stops.use-case.js';
import { GetSummaryUseCase } from './use-cases/get-summary.use-case.js';
import { GetTripsUseCase } from './use-cases/get-trips.use-case.js';

@Module({
  imports: [DevicesModule],
  controllers: [ReportsController],
  providers: [
    PositionsRangeQuery,
    GetPositionsUseCase,
    GetPositionsBatchUseCase,
    GetTripsUseCase,
    GetStopsUseCase,
    GetSummaryUseCase,
  ],
})
export class ReportsModule {}
