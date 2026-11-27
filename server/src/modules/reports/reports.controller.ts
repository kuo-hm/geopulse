import { Controller, Get, Header, Param, ParseIntPipe, Query, Res } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ServerResponse } from 'node:http';
import { z } from 'zod';
import { ReportsService } from './reports.service.js';

const rangeQuerySchema = z.object({
  from: z.coerce.date().default(() => new Date(Date.now() - 24 * 3600 * 1000)),
  to: z.coerce.date().default(() => new Date()),
});

@ApiTags('reports')
@ApiBearerAuth()
@Controller('devices/:id')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('positions')
  @Can.Anyone()
  @ApiOperation({ summary: 'Route playback positions (cursor-paginated)' })
  positions(
    @Param('id', ParseIntPipe) id: number,
    @Query('from', { schema: z.coerce.date().optional() }) from?: Date,
    @Query('to', { schema: z.coerce.date().optional() }) to?: Date,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(2000).default(500) }) limit?: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() }) after?: number,
  ) {
    const start = from ?? new Date(Date.now() - 24 * 3600 * 1000);
    const end = to ?? new Date();
    return this.reports.getPositions(id, start, end, limit ?? 500, after);
  }

  @Get('trips')
  @Can.Anyone()
  @ApiOperation({ summary: 'Traject history with distance, duration, speed, and estimated fuel used/cost' })
  trips(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from: Date; to: Date },
  ) {
    return this.reports.getTrips(id, range.from, range.to);
  }

  @Get('reports/stops')
  @Can.Anyone()
  @ApiOperation({ summary: 'Parking / stop report' })
  stops(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from: Date; to: Date },
  ) {
    return this.reports.getStops(id, range.from, range.to);
  }

  @Get('reports/summary')
  @Can.Anyone()
  @ApiOperation({ summary: 'Mileage, fuel, overspeed, and alarm summary (JSON or CSV via ?format=csv)' })
  async summary(
    @Param('id', ParseIntPipe) id: number,
    @Query('from', { schema: z.coerce.date().optional() }) from?: Date,
    @Query('to', { schema: z.coerce.date().optional() }) to?: Date,
    @Query('format') format?: string,
    @Res({ passthrough: true }) res?: ServerResponse,
  ) {
    const start = from ?? new Date(Date.now() - 24 * 3600 * 1000);
    const end = to ?? new Date();
    const data = await this.reports.getSummary(id, start, end);
    if (format === 'csv' && res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="geopulse-report-${id}.csv"`);
      return this.reports.summaryToCsv(data);
    }
    return data;
  }
}
