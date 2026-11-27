import { Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AlertsService } from './alerts.service.js';

@ApiTags('alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List alerts (cursor-paginated)' })
  list(
    @Query('deviceId', { schema: z.coerce.number().int().positive().optional() }) deviceId?: number,
    @Query('unacknowledgedOnly', { schema: z.stringbool().optional() }) unacknowledgedOnly?: boolean,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(100).default(50) }) limit?: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() }) after?: number,
  ) {
    return this.alerts.list({
      deviceId,
      unacknowledgedOnly,
      limit: limit ?? 50,
      after,
    });
  }

  @Post(':id/ack')
  @Can.Anyone()
  @HttpCode(200)
  @ApiOperation({ summary: 'Acknowledge an alert' })
  ack(@Param('id', ParseIntPipe) id: number) {
    return this.alerts.acknowledge(id);
  }

  @Post('ack-all')
  @Can.Anyone()
  @HttpCode(200)
  @ApiOperation({ summary: 'Acknowledge all unread alerts' })
  ackAll() {
    return this.alerts.acknowledgeAll();
  }
}
