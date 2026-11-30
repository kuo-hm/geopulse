import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands, devices } from '../../../db/schema.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import {
  DEFAULT_ACK_TIMEOUT_MS,
  GATEWAY_DISPATCH_TIMEOUT_MS,
} from '../domain/command-protocol.js';

@Injectable()
export class SweepCommandTimeoutsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(
    now = new Date(),
  ): Promise<{ gatewayTimedOut: number; ackTimedOut: number; offlineExpired: number }> {
    const gatewayCutoff = new Date(now.getTime() - GATEWAY_DISPATCH_TIMEOUT_MS);

    const gwExpired = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'Gateway delivery timeout (no TCP confirmation)' })
      .where(
        and(
          eq(commands.status, 'pending'),
          isNotNull(commands.dispatchedAt),
          lt(commands.dispatchedAt, gatewayCutoff),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const fallbackAckCutoff = new Date(now.getTime() - DEFAULT_ACK_TIMEOUT_MS);
    const ackExpiredByDeadline = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'No response from tracker (ACK timeout)' })
      .where(
        and(
          eq(commands.status, 'sent'),
          isNotNull(commands.expiresAt),
          lt(commands.expiresAt, now),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const ackExpiredLegacy = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'No response from tracker (ACK timeout)' })
      .where(
        and(
          eq(commands.status, 'sent'),
          isNull(commands.expiresAt),
          isNotNull(commands.sentAt),
          lt(commands.sentAt, fallbackAckCutoff),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const offlineExpired = await this.db
      .update(commands)
      .set({ status: 'failed', errorMsg: 'Expired while device offline' })
      .where(
        and(
          eq(commands.status, 'pending'),
          isNull(commands.dispatchedAt),
          isNotNull(commands.expiresAt),
          lt(commands.expiresAt, now),
        ),
      )
      .returning({ id: commands.id, deviceId: commands.deviceId });

    const allExpired: Array<{ id: number; deviceId: number; reason: string }> = [
      ...gwExpired.map((r) => ({ ...r, reason: 'Gateway delivery timeout (no TCP confirmation)' })),
      ...ackExpiredByDeadline.map((r) => ({
        ...r,
        reason: 'No response from tracker (ACK timeout)',
      })),
      ...ackExpiredLegacy.map((r) => ({ ...r, reason: 'No response from tracker (ACK timeout)' })),
      ...offlineExpired.map((r) => ({ ...r, reason: 'Expired while device offline' })),
    ];

    if (allExpired.length > 0) {
      const ownerCache = new Map<number, number>();
      for (const item of allExpired) {
        let ownerId = ownerCache.get(item.deviceId);
        if (ownerId == null) {
          const [dev] = await this.db
            .select({ ownerId: devices.ownerId })
            .from(devices)
            .where(eq(devices.id, item.deviceId));
          if (dev) {
            ownerId = dev.ownerId;
            ownerCache.set(item.deviceId, ownerId);
          }
        }
        if (ownerId != null) {
          this.broadcaster.broadcastCommandResult(
            ownerId,
            item.deviceId,
            item.id,
            'failed',
            item.reason,
          );
        }
      }
    }

    return {
      gatewayTimedOut: gwExpired.length,
      ackTimedOut: ackExpiredByDeadline.length + ackExpiredLegacy.length,
      offlineExpired: offlineExpired.length,
    };
  }
}
