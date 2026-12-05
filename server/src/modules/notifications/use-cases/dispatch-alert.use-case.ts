import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens, users, type Alert, type Device } from '../../../db/schema.js';
import { MailService } from '../../../mail/mail.service.js';
import { ExpoPushClient } from '../expo-push.client.js';
import { KnockService } from '../knock.service.js';
import { RealtimeBroadcasterService } from '../realtime-broadcaster.service.js';

@Injectable()
export class DispatchAlertUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly broadcaster: RealtimeBroadcasterService,
    private readonly mail: MailService,
    private readonly expoPush: ExpoPushClient,
    private readonly knock: KnockService,
  ) {}

  async execute(device: Device, alert: Alert): Promise<void> {
    this.broadcaster.broadcastAlert(device, alert);

    const [owner] = await this.db.select().from(users).where(eq(users.id, device.ownerId));
    if (
      owner?.emailAlertsEnabled &&
      (alert.severity === 'critical' || alert.severity === 'warning')
    ) {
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

    const tokens = await this.db
      .select()
      .from(pushTokens)
      .where(eq(pushTokens.userId, device.ownerId));
    const expoTokens = tokens.filter((t) => t.provider === 'expo').map((t) => t.token);
    if (expoTokens.length === 0) return;

    if (owner && this.knock.isEnabled()) {
      const sentViaKnock = await this.knock.triggerAlertPush(owner, device, alert, expoTokens);
      if (sentViaKnock) return;
    }

    this.expoPush.sendAlertPush(device, alert, expoTokens);
  }
}
