import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { type SendCommandInput, sendCommandSchema } from './commands.schemas.js';
import { CommandsService } from './commands.service.js';

@ApiTags('commands')
@ApiBearerAuth()
@Controller('devices/:id/commands')
export class CommandsController {
  constructor(private readonly commands: CommandsService) {}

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
}
