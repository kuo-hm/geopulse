import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, notInArray } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands, devices } from '../../../db/schema.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { getAckTimeoutMs } from '../domain/command-protocol.js';

@Injectable()
export class HandleCommandResultUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(map: Record<string, string>): Promise<void> {
    const commandId = Number(map.commandId);
    if (!Number.isInteger(commandId) || commandId <= 0) return;

    const status = (map.status as 'pending' | 'sent' | 'acked' | 'failed') || 'sent';
    const [existing] = await this.db.select().from(commands).where(eq(commands.id, commandId));
    if (!existing) return;
    if (
      existing.status === 'acked' ||
      existing.status === 'failed' ||
      existing.status === 'cancelled'
    ) {
      return;
    }

    const now = new Date();
    const patch: Partial<typeof commands.$inferInsert> = {
      status,
      errorMsg: map.errorMsg || null,
    };
    if (status === 'sent') {
      patch.sentAt = now;
      patch.expiresAt = new Date(now.getTime() + getAckTimeoutMs(existing.commandType));
    } else if (status === 'pending' && map.errorMsg === 'device offline') {
      patch.dispatchedAt = null;
    }

    const [updated] = await this.db
      .update(commands)
      .set(patch)
      .where(
        and(
          eq(commands.id, commandId),
          notInArray(commands.status, ['acked', 'failed', 'cancelled']),
        ),
      )
      .returning();

    if (updated) {
      const [device] = await this.db
        .select()
        .from(devices)
        .where(eq(devices.id, updated.deviceId));
      if (device) {
        if (
          status === 'pending' &&
          map.errorMsg === 'device offline' &&
          device.status === 'online'
        ) {
          await this.db
            .update(devices)
            .set({ status: 'offline' })
            .where(eq(devices.id, device.id));
          this.broadcaster.broadcastDeviceStatus(device.ownerId, device.id, device.imei, 'offline');
        }
        this.broadcaster.broadcastCommandResult(
          device.ownerId,
          device.id,
          updated.id,
          status,
          map.errorMsg,
        );
      }
    }
  }
}
