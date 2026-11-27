import { Controller, Get, Header, Param, ParseIntPipe, Query, Res } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ServerResponse } from 'node:http';
import { z } from 'zod';
import { ReportsService } from './reports.service.js';

const dateStringSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date string')
  .meta({ format: 'date-time' });

const rangeQuerySchema = z.object({
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

function resolveRange(from?: string, to?: string): { start: Date; end: Date } {
  return {
    start: from ? new Date(from) : new Date(Date.now() - 24 * 3600 * 1000),
    end: to ? new Date(to) : new Date(),
  };
}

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
    @Query('from', { schema: dateStringSchema.optional() }) from?: string,
    @Query('to', { schema: dateStringSchema.optional() }) to?: string,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(2000).default(500) }) limit?: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() }) after?: number,
  ) {
    const { start, end } = resolveRange(from, to);
    return this.reports.getPositions(id, start, end, limit ?? 500, after);
  }

  @Get('trips')
  @Can.Anyone()
  @ApiOperation({ summary: 'Traject history with distance, duration, speed, and estimated fuel used/cost' })
  trips(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from?: string; to?: string },
  ) {
    const { start, end } = resolveRange(range.from, range.to);
    return this.reports.getTrips(id, start, end);
  }

  @Get('reports/stops')
  @Can.Anyone()
  @ApiOperation({ summary: 'Parking / stop report' })
  stops(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from?: string; to?: string },
  ) {
    const { start, end } = resolveRange(range.from, range.to);
    return this.reports.getStops(id, start, end);
  }

  @Get('reports/summary')
  @Can.Anyone()
  @ApiOperation({ summary: 'Mileage, fuel, overspeed, and alarm summary (JSON or CSV via ?format=csv)' })
  async summary(
    @Param('id', ParseIntPipe) id: number,
    @Query('from', { schema: dateStringSchema.optional() }) from?: string,
    @Query('to', { schema: dateStringSchema.optional() }) to?: string,
    @Query('format') format?: string,
    @Res({ passthrough: true }) res?: ServerResponse,
  ) {
    const { start, end } = resolveRange(from, to);
    const data = await this.reports.getSummary(id, start, end);
    if (format === 'csv' && res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="geopulse-report-${id}.csv"`);
      return this.reports.summaryToCsv(data);
    }
    return data;
  }
}
