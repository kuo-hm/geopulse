import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { pushTokens, users, type Alert, type Device } from '../../db/schema.js';
import { MailService } from '../../mail/mail.service.js';
import { RealtimeGateway } from './realtime.gateway.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly gateway: RealtimeGateway,
    private readonly mail: MailService,
  ) {}

  broadcastPosition(device: Device, position: Record<string, unknown>) {
    this.gateway.emitToUser(device.ownerId, 'position', position);
    this.gateway.emitToDevice(device.id, 'position', position);
  }

  broadcastDeviceStatus(ownerId: number, deviceId: number, imei: string, status: 'online' | 'offline') {
    const payload = { deviceId, imei, status, timestamp: new Date().toISOString() };
    this.gateway.emitToUser(ownerId, 'device_status', payload);
    this.gateway.emitToDevice(deviceId, 'device_status', payload);
  }

  broadcastDeviceData(
    ownerId: number,
    deviceId: number,
    imei: string,
    frameType: string,
    rawPayload: string,
  ) {
    const payload = { deviceId, imei, frameType, rawPayload, receivedAt: new Date().toISOString() };
    this.gateway.emitToUser(ownerId, 'device_data', payload);
    this.gateway.emitToDevice(deviceId, 'device_data', payload);
  }

  broadcastCommandResult(
    ownerId: number,
    deviceId: number,
    commandId: number,
    status: string,
    errorMsg?: string | null,
    responsePayload?: string | null,
  ) {
    const payload = {
      commandId,
      deviceId,
      status,
      errorMsg: errorMsg || undefined,
      responsePayload: responsePayload || undefined,
      timestamp: new Date().toISOString(),
    };
    this.gateway.emitToUser(ownerId, 'command_result', payload);
    this.gateway.emitToDevice(deviceId, 'command_result', payload);
  }

  async dispatchAlert(device: Device, alert: Alert) {
    this.gateway.emitToUser(device.ownerId, 'alert', alert);
    this.gateway.emitToDevice(device.id, 'alert', alert);

    const [owner] = await this.db.select().from(users).where(eq(users.id, device.ownerId));
    if (owner?.emailAlertsEnabled && (alert.severity === 'critical' || alert.severity === 'warning')) {
      await this.mail.sendAlertEmail(
        owner.email,
        device.name,
        device.imei,
        alert.type,
        alert.message,
        alert.lat,
        alert.lon,
      );
    }

    // Mobile push notification hook (ready for FCM / Expo when mobile/ is built)
    const tokens = await this.db.select().from(pushTokens).where(eq(pushTokens.userId, device.ownerId));
    if (tokens.length > 0) {
      this.logger.debug('Push notification queued for mobile tokens', {
        count: tokens.length,
        alertType: alert.type,
        deviceId: device.id,
      });
    }
  }

  async registerPushToken(
    userId: number,
    input: { platform: 'ios' | 'android' | 'web'; provider: 'fcm' | 'expo' | 'apns'; token: string },
  ) {
    const [saved] = await this.db
      .insert(pushTokens)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: pushTokens.token,
        set: { userId, platform: input.platform, provider: input.provider },
      })
      .returning();
    return saved;
  }

  listPushTokens(userId: number) {
    return this.db.select().from(pushTokens).where(eq(pushTokens.userId, userId));
  }

  async removePushToken(userId: number, id: number): Promise<void> {
    await this.db.delete(pushTokens).where(and(eq(pushTokens.id, id), eq(pushTokens.userId, userId)));
  }
}
