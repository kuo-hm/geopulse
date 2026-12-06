import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { type LogFuelInput, logFuelSchema } from './devices.schemas.js';
import { DeleteFuelLogUseCase } from './use-cases/delete-fuel-log.use-case.js';
import { ListFuelLogsUseCase } from './use-cases/list-fuel-logs.use-case.js';
import { LogFuelUseCase } from './use-cases/log-fuel.use-case.js';

const optionalDateSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date string')
  .optional();

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices/:id/fuel')
export class DeviceFuelController {
  constructor(
    private readonly logFuelUseCase: LogFuelUseCase,
    private readonly listFuelLogsUseCase: ListFuelLogsUseCase,
    private readonly deleteFuelLogUseCase: DeleteFuelLogUseCase,
  ) {}

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Log a fuel refill, full tank, or manual tank level calibration' })
  logFuel(@Param('id', ParseIntPipe) id: number, @Body({ schema: logFuelSchema }) body: LogFuelInput) {
    return this.logFuelUseCase.execute(id, body);
  }

  @Get('logs')
  @Can.Anyone()
  @ApiOperation({ summary: 'List fuel refill & calibration logs with cost/volume summary' })
  listFuelLogs(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(200).default(50) }) limit: number,
    @Query('from', { schema: optionalDateSchema }) from?: string,
    @Query('to', { schema: optionalDateSchema }) to?: string,
  ) {
    const start = from ? new Date(from) : undefined;
    const end = to ? new Date(to) : undefined;
    if (start && end && start.getTime() > end.getTime()) {
      throw new BadRequestException('Invalid date range: "from" must be before or equal to "to"');
    }
    return this.listFuelLogsUseCase.execute(id, limit, start, end);
  }

  @Delete('logs/:logId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Delete a fuel log entry' })
  deleteFuelLog(
    @Param('id', ParseIntPipe) id: number,
    @Param('logId', ParseIntPipe) logId: number,
  ) {
    return this.deleteFuelLogUseCase.execute(id, logId);
  }
}
