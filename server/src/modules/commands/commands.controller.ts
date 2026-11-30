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
import { TRACKER_PRESET_LIST } from './domain/presets.js';
import { ApplyPresetUseCase } from './use-cases/apply-preset.use-case.js';
import { CancelCommandUseCase } from './use-cases/cancel-command.use-case.js';
import { ListCommandsUseCase } from './use-cases/list-commands.use-case.js';
import { RetryCommandUseCase } from './use-cases/retry-command.use-case.js';
import { SendCommandUseCase } from './use-cases/send-command.use-case.js';

@ApiTags('commands')
@ApiBearerAuth()
@Controller('devices/:id/commands')
export class CommandsController {
  constructor(
    private readonly sendCommand: SendCommandUseCase,
    private readonly applyPresetUseCase: ApplyPresetUseCase,
    private readonly listCommands: ListCommandsUseCase,
    private readonly retryCommand: RetryCommandUseCase,
    private readonly cancelCommand: CancelCommandUseCase,
  ) {}

  @Get('presets')
  @Can.Anyone()
  @ApiOperation({
    summary: 'List available tracker settings presets (max_tracking, balanced, battery_friendly)',
  })
  listPresets() {
    return { presets: TRACKER_PRESET_LIST };
  }

  @Post('preset')
  @Can.Anyone()
  @ApiOperation({
    summary:
      'Apply a tracker settings preset (dispatches interval, sleep, angle, shock, low-voltage commands)',
  })
  applyPreset(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: applyPresetSchema }) body: ApplyPresetInput,
  ) {
    return this.applyPresetUseCase.execute(id, body.preset);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Send or queue a remote control command (cut_oil, resume_oil, arm, disarm, etc.)',
  })
  send(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: sendCommandSchema }) body: SendCommandInput,
  ) {
    return this.sendCommand.execute(id, body);
  }

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List device command audit history' })
  list(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(100).default(50) }) limit: number,
    @Query('after', { schema: z.coerce.number().int().positive().optional() }) after?: number,
  ) {
    return this.listCommands.execute(id, limit, after);
  }

  @Post(':commandId/retry')
  @Can.Anyone()
  @ApiOperation({ summary: 'Retry a failed or cancelled command' })
  retry(
    @Param('id', ParseIntPipe) id: number,
    @Param('commandId', ParseIntPipe) commandId: number,
  ) {
    return this.retryCommand.execute(id, commandId);
  }

  @Delete(':commandId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Cancel a pending queued command' })
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Param('commandId', ParseIntPipe) commandId: number,
  ) {
    return this.cancelCommand.execute(id, commandId);
  }
}
