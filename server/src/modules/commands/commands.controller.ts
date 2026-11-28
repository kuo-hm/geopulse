import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  type ApplyPresetInput,
  applyPresetSchema,
  type SendCommandInput,
  sendCommandSchema,
} from './commands.schemas.js';
import { CommandsService } from './commands.service.js';
import { TRACKER_PRESET_LIST } from './presets.js';

@ApiTags('commands')
@ApiBearerAuth()
@Controller('devices/:id/commands')
export class CommandsController {
  constructor(private readonly commands: CommandsService) {}

  @Get('presets')
  @Can.Anyone()
  @ApiOperation({ summary: 'List available tracker settings presets (max_tracking, balanced, battery_friendly)' })
  listPresets() {
    return { presets: TRACKER_PRESET_LIST };
  }

  @Post('preset')
  @Can.Anyone()
  @ApiOperation({ summary: 'Apply a tracker settings preset (dispatches interval, sleep, angle, shock, low-voltage commands)' })
  applyPreset(@Param('id', ParseIntPipe) id: number, @Body({ schema: applyPresetSchema }) body: ApplyPresetInput) {
    return this.commands.applyPreset(id, body.preset);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Send or queue a remote control command (cut_oil, resume_oil, arm, disarm, etc.)' })
  send(@Param('id', ParseIntPipe) id: number, @Body({ schema: sendCommandSchema }) body: SendCommandInput) {
    return this.commands.send(id, body);
  }

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List device command audit history' })
  list(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(100).default(50) }) limit: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() }) after?: number,
  ) {
    return this.commands.list(id, limit, after);
  }

  @Post(':commandId/retry')
  @Can.Anyone()
  @ApiOperation({ summary: 'Retry a failed or cancelled command' })
  retry(
    @Param('id', ParseIntPipe) id: number,
    @Param('commandId', ParseIntPipe) commandId: number,
  ) {
    return this.commands.retry(id, commandId);
  }

  @Delete(':commandId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Cancel a pending queued command' })
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Param('commandId', ParseIntPipe) commandId: number,
  ) {
    return this.commands.cancel(id, commandId);
  }
}
