import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { commands, devices } from '../../db/schema.js';
import { RedisService } from '../../redis/redis.service.js';
import { DevicesService } from '../devices/devices.service.js';
import type { SendCommandInput } from './commands.schemas.js';

export const CHANNEL_COMMANDS = 'gps:commands';

@Injectable()
export class CommandsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly devicesService: DevicesService,
    private readonly redis: RedisService,
  ) {}

  async send(deviceId: number, input: SendCommandInput) {
    const user = this.authContext.requireUser();
    const { device } = await this.devicesService.findAccessible(deviceId, 'control');
    const rawCommand = buildCobanCommand(device.imei, input.commandType, input.params);

    const [cmd] = await this.db
      .insert(commands)
      .values({
        deviceId: device.id,
        userId: user.id,
        commandType: input.commandType,
        params: input.params ?? null,
        rawCommand,
        status: 'pending',
      })
      .returning();

    // Reflect desired state flags on device
    const devicePatch: Partial<typeof devices.$inferInsert> = {};
    if (input.commandType === 'cut_oil') devicePatch.immobilized = true;
    if (input.commandType === 'resume_oil') devicePatch.immobilized = false;
    if (input.commandType === 'arm') devicePatch.armed = true;
    if (input.commandType === 'disarm') devicePatch.armed = false;
    if (Object.keys(devicePatch).length > 0) {
      await this.db.update(devices).set(devicePatch).where(eq(devices.id, device.id));
    }

    if (device.status === 'online') {
      await this.publishToGateway(cmd.id, device.imei, input.commandType, rawCommand, input.params);
      const [updated] = await this.db
        .update(commands)
        .set({ status: 'sent', sentAt: new Date() })
        .where(eq(commands.id, cmd.id))
        .returning();
      return updated;
    }

    return cmd;
  }

  async list(deviceId: number, limit = 50, after?: number) {
    await this.devicesService.findAccessible(deviceId, 'view');
    const rows = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), after ? lt(commands.id, after) : undefined))
      .orderBy(desc(commands.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async flushPendingForDevice(deviceId: number, imei: string): Promise<number> {
    const pending = await this.db
      .select()
      .from(commands)
      .where(and(eq(commands.deviceId, deviceId), eq(commands.status, 'pending')))
      .orderBy(asc(commands.id));

    for (const cmd of pending) {
      await this.publishToGateway(cmd.id, imei, cmd.commandType, cmd.rawCommand, cmd.params ?? undefined);
      await this.db
        .update(commands)
        .set({ status: 'sent', sentAt: new Date() })
        .where(eq(commands.id, cmd.id));
    }
    return pending.length;
  }

  private async publishToGateway(
    commandId: number,
    imei: string,
    commandType: string,
    rawCommand: string,
    params?: Record<string, unknown>,
  ) {
    await this.redis.client.publish(
      CHANNEL_COMMANDS,
      JSON.stringify({ commandId, imei, commandType, rawCommand, params }),
    );
  }
}

export function buildCobanCommand(
  imei: string,
  commandType: string,
  params?: SendCommandInput['params'],
): string {
  switch (commandType) {
    case 'cut_oil':
      return `**,imei:${imei},J;`;
    case 'resume_oil':
      return `**,imei:${imei},K;`;
    case 'arm':
      return `**,imei:${imei},L;`;
    case 'disarm':
      return `**,imei:${imei},M;`;
    case 'locate':
      return `**,imei:${imei},B;`;
    case 'clear_alarm':
      return `**,imei:${imei},E;`;
    case 'set_interval': {
      const interval =
        params?.interval ?? (params?.seconds ? `${String(params.seconds).padStart(3, '0')}s` : '030s');
      return `**,imei:${imei},C,${interval};`;
    }
    case 'set_overspeed': {
      const speed = String(params?.speedKmh ?? 120).padStart(3, '0');
      return `**,imei:${imei},H,${speed};`;
    }
    case 'set_move': {
      const radius = String(params?.radiusM ?? 200).padStart(4, '0');
      return `**,imei:${imei},F,${radius};`;
    }
    case 'set_sleep': {
      const mode = params?.mode ?? 'time';
      return `**,imei:${imei},S,${mode};`;
    }
    default:
      return `**,imei:${imei},B;`;
  }
}
