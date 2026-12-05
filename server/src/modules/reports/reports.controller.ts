import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ServerResponse } from 'node:http';
import { z } from 'zod';
import { summaryToCsv } from './domain/summary-csv.js';
import { GetPositionsBatchUseCase } from './use-cases/get-positions-batch.use-case.js';
import { GetPositionsUseCase } from './use-cases/get-positions.use-case.js';
import { GetStopsUseCase } from './use-cases/get-stops.use-case.js';
import { GetSummaryUseCase } from './use-cases/get-summary.use-case.js';
import { GetTripsUseCase } from './use-cases/get-trips.use-case.js';

const dateStringSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date string')
  .meta({ format: 'date-time' });

const rangeQuerySchema = z.object({
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

const positionsBatchSchema = z.object({
  ranges: z
    .array(
      z.object({
        id: z.string().min(1).max(128).optional(),
        from: dateStringSchema,
        to: dateStringSchema,
      }),
    )
    .min(1)
    .max(15),
  limitPerRange: z.coerce.number().int().min(1).max(2000).default(1000),
});

function resolveRange(from?: string, to?: string): { start: Date; end: Date } {
  const start = from ? new Date(from) : new Date(Date.now() - 24 * 3600 * 1000);
  const end = to ? new Date(to) : new Date();
  if (start.getTime() > end.getTime()) {
    throw new BadRequestException('Invalid date range: "from" must be before or equal to "to"');
  }
  return { start, end };
}

@ApiTags('reports')
@ApiBearerAuth()
@Controller('devices/:id')
export class ReportsController {
  constructor(
    private readonly getPositions: GetPositionsUseCase,
    private readonly getPositionsBatch: GetPositionsBatchUseCase,
    private readonly getTrips: GetTripsUseCase,
    private readonly getStops: GetStopsUseCase,
    private readonly getSummary: GetSummaryUseCase,
  ) {}

  @Get('positions')
  @Can.Anyone()
  @ApiOperation({ summary: 'Route playback positions (cursor-paginated)' })
  positions(
    @Param('id', ParseIntPipe) id: number,
    @Query('from', { schema: dateStringSchema.optional() }) from?: string,
    @Query('to', { schema: dateStringSchema.optional() }) to?: string,
    @Query('limit', {
      schema: z.coerce.number().int().min(1).max(2000).default(500),
    })
    limit?: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() })
    after?: number,
  ) {
    const { start, end } = resolveRange(from, to);
    return this.getPositions.execute(id, start, end, limit ?? 500, after);
  }

  @Post('positions/batch')
  @HttpCode(200)
  @Can.Anyone()
  @ApiOperation({ summary: 'Fetch sanitized playback positions for multiple time ranges' })
  positionsBatch(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: positionsBatchSchema })
    body: {
      ranges: Array<{ id?: string; from: string; to: string }>;
      limitPerRange: number;
    },
  ) {
    const parsedRanges = body.ranges.map((r, idx) => {
      const { start, end } = resolveRange(r.from, r.to);
      return { id: r.id ?? String(idx), from: start, to: end };
    });
    return this.getPositionsBatch.execute(id, parsedRanges, body.limitPerRange);
  }

  @Get('trips')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Traject history with distance, duration, speed, and estimated fuel used/cost',
  })
  trips(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from?: string; to?: string },
  ) {
    const { start, end } = resolveRange(range.from, range.to);
    return this.getTrips.execute(id, start, end);
  }

  @Get('reports/stops')
  @Can.Anyone()
  @ApiOperation({ summary: 'Parking / stop report' })
  stops(
    @Param('id', ParseIntPipe) id: number,
    @Query({ schema: rangeQuerySchema }) range: { from?: string; to?: string },
  ) {
    const { start, end } = resolveRange(range.from, range.to);
    return this.getStops.execute(id, start, end);
  }

  @Get('reports/summary')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Mileage, fuel, overspeed, and alarm summary (JSON or CSV via ?format=csv)',
  })
  async summary(
    @Param('id', ParseIntPipe) id: number,
    @Query('from', { schema: dateStringSchema.optional() }) from?: string,
    @Query('to', { schema: dateStringSchema.optional() }) to?: string,
    @Query('format') format?: string,
    @Res({ passthrough: true }) res?: ServerResponse,
  ) {
    const { start, end } = resolveRange(from, to);
    const data = await this.getSummary.execute(id, start, end);
    if (format === 'csv' && res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="geopulse-report-${id}.csv"`);
      return summaryToCsv(data);
    }
    return data;
  }
}
