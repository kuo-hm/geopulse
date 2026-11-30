import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices } from '../../../db/schema.js';
import { FlushPendingCommandsUseCase } from '../../commands/use-cases/flush-pending-commands.use-case.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';

@Injectable()
export class HandleDeviceStatusUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly broadcaster: RealtimeBroadcasterService,
    private readonly flushPendingCommands: FlushPendingCommandsUseCase,
  ) {}

  async execute(imei: string, status: 'online' | 'offline'): Promise<void> {
    if (!imei || !status) return;
    const [device] = await this.db
      .update(devices)
      .set({ status, lastSeenAt: new Date() })
      .where(eq(devices.imei, imei))
      .returning();
    if (!device) return;

    this.broadcaster.broadcastDeviceStatus(device.ownerId, device.id, device.imei, status);
    if (status === 'online') {
      await this.flushPendingCommands.execute(device.id, device.imei);
    }
  }
}
