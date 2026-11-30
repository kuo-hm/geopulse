import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { commands, devices } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { CommandGatewayPublisher } from '../command-gateway.publisher.js';
import type { SendCommandInput } from '../commands.schemas.js';
import {
  buildCobanCommand,
  buildDeviceSettingsPatch,
  GATEWAY_DISPATCH_TIMEOUT_MS,
  getOfflineExpiryMs,
  SETTING_COMMAND_TYPES,
} from '../domain/command-protocol.js';

@Injectable()
export class SendCommandUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly deviceAccess: DeviceAccessService,
    private readonly publisher: CommandGatewayPublisher,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(
    deviceId: number,
    input: SendCommandInput,
    options?: { skipSettingsSync?: boolean },
  ) {
    const user = this.authContext.requireUser();
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const rawCommand = buildCobanCommand(device.imei, input.commandType, input.params);

    if (SETTING_COMMAND_TYPES.has(input.commandType)) {
      const superseded = await this.db
        .update(commands)
        .set({ status: 'cancelled', errorMsg: 'Superseded by newer command' })
        .where(
          and(
            eq(commands.deviceId, device.id),
            eq(commands.commandType, input.commandType),
            eq(commands.status, 'pending'),
          ),
        )
        .returning({ id: commands.id });
      for (const old of superseded) {
        this.broadcaster.broadcastCommandResult(
          device.ownerId,
          device.id,
          old.id,
          'cancelled',
          'Superseded by newer command',
        );
      }
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + getOfflineExpiryMs(input.commandType));

    const [cmd] = await this.db
      .insert(commands)
      .values({
        deviceId: device.id,
        userId: user.id,
        commandType: input.commandType,
        params: input.params ?? null,
        rawCommand,
        status: 'pending',
        expiresAt,
      })
      .returning();

    const devicePatch: Partial<typeof devices.$inferInsert> = options?.skipSettingsSync
      ? {}
      : buildDeviceSettingsPatch(input.commandType, input.params);

    if (Object.keys(devicePatch).length > 0) {
      const [updatedDevice] = await this.db
        .update(devices)
        .set(devicePatch)
        .where(eq(devices.id, device.id))
        .returning();
      if (updatedDevice) {
        this.broadcaster.broadcastDeviceSettings(updatedDevice);
      }
    }

    if (device.status === 'online') {
      const receivers = await this.publisher.publish({
        commandId: cmd.id,
        imei: device.imei,
        commandType: input.commandType,
        rawCommand,
        params: input.params,
      });
      if (receivers === 0) {
        const errMsg = 'TCP gateway unavailable (no active subscriber)';
        const [failed] = await this.db
          .update(commands)
          .set({ status: 'failed', errorMsg: errMsg })
          .where(eq(commands.id, cmd.id))
          .returning();
        this.broadcaster.broadcastCommandResult(
          device.ownerId,
          device.id,
          cmd.id,
          'failed',
          errMsg,
        );
        return failed ?? cmd;
      }

      const dispatchedAt = new Date();
      const [dispatched] = await this.db
        .update(commands)
        .set({
          dispatchedAt,
          expiresAt: new Date(dispatchedAt.getTime() + GATEWAY_DISPATCH_TIMEOUT_MS),
        })
        .where(eq(commands.id, cmd.id))
        .returning();
      return dispatched ?? cmd;
    }

    return cmd;
  }
}
