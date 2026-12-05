import Knock from '@knocklabs/node';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../config/env.schema.js';
import type { Alert, Device, User } from '../../db/schema.js';

export interface KnockUserIdentity {
  id: number;
  name: string;
  email: string;
}

export interface KnockTestPushResult {
  ok: boolean;
  provider: 'knock' | 'disabled';
  workflowRunId?: string;
  reason?: string;
}

@Injectable()
export class KnockService {
  private readonly logger = new Logger(KnockService.name);
  private readonly client: Knock | null;
  private readonly expoChannelId: string;
  private readonly alertWorkflowKey: string;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    const apiKey = this.config.get('KNOCK_SECRET_API_KEY', { infer: true })?.trim() ?? '';
    this.expoChannelId = this.config.get('KNOCK_EXPO_CHANNEL_ID', { infer: true })?.trim() ?? '';
    this.alertWorkflowKey =
      this.config.get('KNOCK_ALERT_WORKFLOW_KEY', { infer: true })?.trim() || 'vehicle-alert';
    this.client = apiKey.length > 0 ? new Knock({ apiKey }) : null;
  }

  isEnabled(): boolean {
    return this.client !== null && this.expoChannelId.length > 0;
  }

  async syncUserPushTokens(user: KnockUserIdentity, expoTokens: string[]): Promise<void> {
    if (!this.client || !this.expoChannelId) return;

    const userId = String(user.id);
    const uniqueTokens = [...new Set(expoTokens.filter(Boolean))];

    try {
      if (uniqueTokens.length > 0) {
        await this.client.users.update(userId, {
          name: user.name,
          email: user.email,
          channel_data: {
            [this.expoChannelId]: {
              tokens: uniqueTokens,
            },
          },
        });
      } else {
        await this.client.users.update(userId, {
          name: user.name,
          email: user.email,
        });
        await this.client.users.unsetChannelData(userId, this.expoChannelId).catch(() => undefined);
      }
    } catch (err: unknown) {
      this.logger.warn('Knock push token sync failed', {
        userId: user.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async triggerAlertPush(
    owner: KnockUserIdentity,
    device: Device,
    alert: Alert,
    expoTokens: string[],
  ): Promise<boolean> {
    if (!this.client || !this.expoChannelId) return false;
    const uniqueTokens = [...new Set(expoTokens.filter(Boolean))];
    if (uniqueTokens.length === 0) return false;

    const isCritical = alert.severity === 'critical';
    const title = `${device.name} · ${alert.severity.toUpperCase()}`;

    try {
      await this.client.workflows.trigger(this.alertWorkflowKey, {
        recipients: [
          {
            id: String(owner.id),
            name: owner.name,
            email: owner.email,
            channel_data: {
              [this.expoChannelId]: {
                tokens: uniqueTokens,
              },
            },
          },
        ],
        data: {
          title,
          body: alert.message,
          alertId: String(alert.id),
          deviceId: String(device.id),
          deviceName: device.name,
          type: alert.type,
          severity: alert.severity,
          lat: alert.lat,
          lon: alert.lon,
          channelId: isCritical ? 'critical-alarms' : 'telemetry-updates',
          priority: isCritical ? 'high' : 'default',
        },
      });
      return true;
    } catch (err: unknown) {
      this.logger.warn('Knock alert workflow trigger failed', {
        userId: owner.id,
        deviceId: device.id,
        alertId: alert.id,
        error: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  async triggerTestPush(
    user: Pick<User, 'id' | 'name' | 'email'>,
    expoTokens: string[],
  ): Promise<KnockTestPushResult> {
    if (!this.client || !this.expoChannelId) {
      return {
        ok: false,
        provider: 'disabled',
        reason: 'Knock is not configured (KNOCK_SECRET_API_KEY / KNOCK_EXPO_CHANNEL_ID missing)',
      };
    }

    const uniqueTokens = [...new Set(expoTokens.filter(Boolean))];
    if (uniqueTokens.length === 0) {
      return {
        ok: false,
        provider: 'knock',
        reason: 'No registered Expo push tokens found for this account',
      };
    }

    const response = await this.client.workflows.trigger(this.alertWorkflowKey, {
      recipients: [
        {
          id: String(user.id),
          name: user.name,
          email: user.email,
          channel_data: {
            [this.expoChannelId]: {
              tokens: uniqueTokens,
            },
          },
        },
      ],
      data: {
        title: 'GeoPulse · TEST',
        body: 'Push notifications via Knock are active on this device.',
        alertId: '0',
        deviceId: '0',
        deviceName: 'GeoPulse',
        type: 'test_push',
        severity: 'info',
        channelId: 'telemetry-updates',
        priority: 'default',
      },
    });

    return {
      ok: true,
      provider: 'knock',
      workflowRunId: response.workflow_run_id,
    };
  }
}
