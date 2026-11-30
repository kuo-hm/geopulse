import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';

@Injectable()
export class CancelCommandUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(deviceId: number, commandId: number) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const [existing] = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.id, commandId), eq(commands.deviceId, device.id)));
    if (!existing) throw new NotFoundException('Command not found');
    if (existing.status !== 'pending') {
      throw new BadRequestException(`Cannot cancel command in "${existing.status}" state`);
    }

    const [updated] = await this.db
      .update(commands)
      .set({ status: 'cancelled', errorMsg: 'Cancelled by user' })
      .where(eq(commands.id, existing.id))
      .returning();

    this.broadcaster.broadcastCommandResult(
      device.ownerId,
      device.id,
      existing.id,
      'cancelled',
      'Cancelled by user',
    );
    return updated;
  }
}
