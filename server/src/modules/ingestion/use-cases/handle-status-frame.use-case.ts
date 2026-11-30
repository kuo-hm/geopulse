import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices, type Device } from '../../../db/schema.js';
import { AcknowledgeCommandUseCase } from '../../commands/use-cases/acknowledge-command.use-case.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';

@Injectable()
export class HandleStatusFrameUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly ackCommand: AcknowledgeCommandUseCase,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(device: Device, rawPayload: string): Promise<void> {
    const now = new Date();
    const [statusDevice] = await this.db
      .update(devices)
      .set({
        status: 'online',
        lastSeenAt: now,
        lastStatusRaw: rawPayload,
        lastStatusAt: now,
      })
      .where(eq(devices.id, device.id))
      .returning();

    await this.ackCommand.execute(device, ['query_status'], rawPayload);
    this.broadcaster.broadcastDeviceData(
      device.ownerId,
      device.id,
      device.imei,
      'status',
      rawPayload,
    );
    if (statusDevice) {
      this.broadcaster.broadcastDeviceSettings(statusDevice);
    }
  }
}
