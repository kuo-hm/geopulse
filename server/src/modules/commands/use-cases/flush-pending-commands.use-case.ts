import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands } from '../../../db/schema.js';
import { CommandGatewayPublisher } from '../command-gateway.publisher.js';
import { GATEWAY_DISPATCH_TIMEOUT_MS } from '../domain/command-protocol.js';

@Injectable()
export class FlushPendingCommandsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly publisher: CommandGatewayPublisher,
  ) {}

  async execute(deviceId: number, imei: string): Promise<number> {
    const now = new Date();
    const pending = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), eq(commands.status, 'pending')))
      .orderBy(asc(commands.id));

    let flushed = 0;
    for (let i = 0; i < pending.length; i++) {
      const cmd = pending[i];
      if (cmd.expiresAt && cmd.expiresAt < now) {
        await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: 'Expired while device offline' })
          .where(eq(commands.id, cmd.id));
        continue;
      }

      const receivers = await this.publisher.publish({
        commandId: cmd.id,
        imei,
        commandType: cmd.commandType,
        rawCommand: cmd.rawCommand,
        params: cmd.params ?? undefined,
      });
      if (receivers === 0) {
        await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: 'TCP gateway unavailable (no active subscriber)' })
          .where(eq(commands.id, cmd.id));
        continue;
      }

      const dispatchedAt = new Date();
      await this.db
        .update(commands)
        .set({
          dispatchedAt,
          expiresAt: new Date(dispatchedAt.getTime() + GATEWAY_DISPATCH_TIMEOUT_MS),
        })
        .where(eq(commands.id, cmd.id));
      flushed++;

      if (i < pending.length - 1) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    return flushed;
  }
}
