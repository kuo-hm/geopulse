import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gte, inArray, or } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands, devices, type Device } from '../../../db/schema.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { SETTING_COMMAND_TYPES } from '../domain/command-protocol.js';

@Injectable()
export class AcknowledgeCommandUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(
    device: Device,
    commandTypes: string[],
    rawPayload: string,
    maxAgeMs = 120_000,
  ): Promise<void> {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const [pendingCmd] = await this.db
      .select()
      .from(commands)
      .where(
        and(
          eq(commands.deviceId, device.id),
          inArray(commands.status, ['sent', 'pending']),
          inArray(commands.commandType, commandTypes),
          or(gte(commands.sentAt, cutoff), gte(commands.dispatchedAt, cutoff)),
        ),
      )
      .orderBy(desc(commands.id))
      .limit(1);
    if (!pendingCmd) return;

    const now = new Date();
    await this.db
      .update(commands)
      .set({ status: 'acked', responsePayload: rawPayload, ackedAt: now })
      .where(eq(commands.id, pendingCmd.id));

    if (SETTING_COMMAND_TYPES.has(pendingCmd.commandType)) {
      const [syncedDevice] = await this.db
        .update(devices)
        .set({ settingsSyncedAt: now })
        .where(eq(devices.id, device.id))
        .returning();
      if (syncedDevice) {
        this.broadcaster.broadcastDeviceSettings(syncedDevice);
      }
    }

    this.broadcaster.broadcastCommandResult(
      device.ownerId,
      device.id,
      pendingCmd.id,
      'acked',
      null,
      rawPayload,
    );
  }
}
