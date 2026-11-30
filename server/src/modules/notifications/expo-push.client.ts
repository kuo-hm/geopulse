import { Injectable, Logger } from '@nestjs/common';
import type { Alert, Device } from '../../db/schema.js';

@Injectable()
export class ExpoPushClient {
  private readonly logger = new Logger(ExpoPushClient.name);

  sendAlertPush(device: Device, alert: Alert, tokens: string[]): void {
    if (tokens.length === 0) return;

    const messages = tokens.map((token) => ({
      to: token,
      sound: 'default',
      title: `${device.name} · ${alert.severity.toUpperCase()}`,
      body: alert.message,
      channelId: alert.severity === 'critical' ? 'critical-alarms' : 'telemetry-updates',
      priority: alert.severity === 'critical' ? 'high' : 'normal',
      data: {
        alertId: alert.id,
        deviceId: device.id,
        type: alert.type,
        severity: alert.severity,
      },
    }));

    fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    }).catch((err: unknown) => {
      this.logger.warn('Expo push delivery failed', {
        error: err instanceof Error ? err.message : String(err),
        deviceId: device.id,
      });
    });
  }
}
