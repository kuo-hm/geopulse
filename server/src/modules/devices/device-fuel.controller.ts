import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { type LogFuelInput, logFuelSchema } from './devices.schemas.js';
import { ListFuelLogsUseCase } from './use-cases/list-fuel-logs.use-case.js';
import { LogFuelUseCase } from './use-cases/log-fuel.use-case.js';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices/:id/fuel')
export class DeviceFuelController {
  constructor(
    private readonly logFuelUseCase: LogFuelUseCase,
    private readonly listFuelLogsUseCase: ListFuelLogsUseCase,
  ) {}

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Log a fuel refill, full tank, or manual tank level calibration' })
  logFuel(@Param('id', ParseIntPipe) id: number, @Body({ schema: logFuelSchema }) body: LogFuelInput) {
    return this.logFuelUseCase.execute(id, body);
  }

  @Get('logs')
  @Can.Anyone()
  @ApiOperation({ summary: 'List recent fuel refill & calibration logs' })
  listFuelLogs(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(100).default(30) }) limit: number,
  ) {
    return this.listFuelLogsUseCase.execute(id, limit);
  }
}
