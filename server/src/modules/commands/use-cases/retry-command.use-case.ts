import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import type { SendCommandInput } from '../commands.schemas.js';
import { SendCommandUseCase } from './send-command.use-case.js';

@Injectable()
export class RetryCommandUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly sendCommand: SendCommandUseCase,
  ) {}

  async execute(deviceId: number, commandId: number) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.id, commandId), eq(commands.deviceId, device.id)));
    if (!existing) throw new NotFoundException('Command not found');
    if (existing.status !== 'failed' && existing.status !== 'cancelled') {
      throw new BadRequestException('Only failed or cancelled commands can be retried');
    }

    return this.sendCommand.execute(deviceId, {
      commandType: existing.commandType as SendCommandInput['commandType'],
      params: (existing.params ?? undefined) as SendCommandInput['params'],
    });
  }
}
