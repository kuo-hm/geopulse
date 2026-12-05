import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Alert, Device, User } from '../../db/schema.js';
import { KnockService } from './knock.service.js';

const mockUsersUpdate = vi.fn();
const mockUsersUnsetChannelData = vi.fn();
const mockWorkflowsTrigger = vi.fn();

vi.mock('@knocklabs/node', () => {
  return {
    default: class MockKnock {
      users = {
        update: mockUsersUpdate,
        unsetChannelData: mockUsersUnsetChannelData,
      };
      workflows = {
        trigger: mockWorkflowsTrigger,
      };
    },
  };
});

function makeConfig(values: Record<string, string>) {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService<never, true>;
}

const sampleUser = {
  id: 42,
  name: 'Rider One',
  email: 'rider@geopulse.local',
} as Pick<User, 'id' | 'name' | 'email'>;

const sampleDevice = {
  id: 7,
  ownerId: 42,
  name: 'Voge CU525',
  imei: '868683020123456',
} as Device;

const sampleAlert = {
  id: 99,
  deviceId: 7,
  userId: 42,
  type: 'shock',
  severity: 'critical',
  lat: 33.88,
  lon: -6.96,
  speedKmh: 0,
  message: 'Shock alarm triggered while armed',
  acknowledged: false,
  recordedAt: new Date('2026-12-03T20:00:00Z'),
} as Alert;

describe('KnockService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUsersUpdate.mockResolvedValue({});
    mockUsersUnsetChannelData.mockResolvedValue(undefined);
    mockWorkflowsTrigger.mockResolvedValue({ workflow_run_id: 'wf_run_123' });
  });

  it('reports disabled when secret key or channel ID is missing', () => {
    const svc = new KnockService(
      makeConfig({
        KNOCK_SECRET_API_KEY: '',
        KNOCK_EXPO_CHANNEL_ID: '',
        KNOCK_ALERT_WORKFLOW_KEY: 'vehicle-alert',
      }),
    );
    expect(svc.isEnabled()).toBe(false);
  });

  it('syncs user identity and deduplicated Expo push tokens to Knock', async () => {
    const svc = new KnockService(
      makeConfig({
        KNOCK_SECRET_API_KEY: 'sk_test_123',
        KNOCK_EXPO_CHANNEL_ID: '830f4a9a-88ef-485d-a81b-1c5cd01c6076',
        KNOCK_ALERT_WORKFLOW_KEY: 'vehicle-alert',
      }),
    );

    expect(svc.isEnabled()).toBe(true);
    await svc.syncUserPushTokens(sampleUser, ['ExponentPushToken[aaa]', 'ExponentPushToken[aaa]']);

    expect(mockUsersUpdate).toHaveBeenCalledWith('42', {
      name: 'Rider One',
      email: 'rider@geopulse.local',
      channel_data: {
        '830f4a9a-88ef-485d-a81b-1c5cd01c6076': {
          tokens: ['ExponentPushToken[aaa]'],
        },
      },
    });
  });

  it('unsets channel data when user has no remaining Expo push tokens', async () => {
    const svc = new KnockService(
      makeConfig({
        KNOCK_SECRET_API_KEY: 'sk_test_123',
        KNOCK_EXPO_CHANNEL_ID: '830f4a9a-88ef-485d-a81b-1c5cd01c6076',
        KNOCK_ALERT_WORKFLOW_KEY: 'vehicle-alert',
      }),
    );

    await svc.syncUserPushTokens(sampleUser, []);

    expect(mockUsersUnsetChannelData).toHaveBeenCalledWith(
      '42',
      '830f4a9a-88ef-485d-a81b-1c5cd01c6076',
    );
  });

  it('triggers vehicle-alert workflow with critical channel and inline tokens', async () => {
    const svc = new KnockService(
      makeConfig({
        KNOCK_SECRET_API_KEY: 'sk_test_123',
        KNOCK_EXPO_CHANNEL_ID: '830f4a9a-88ef-485d-a81b-1c5cd01c6076',
        KNOCK_ALERT_WORKFLOW_KEY: 'vehicle-alert',
      }),
    );

    const sent = await svc.triggerAlertPush(sampleUser, sampleDevice, sampleAlert, [
      'ExponentPushToken[xyz]',
    ]);

    expect(sent).toBe(true);
    expect(mockWorkflowsTrigger).toHaveBeenCalledWith('vehicle-alert', {
      recipients: [
        {
          id: '42',
          name: 'Rider One',
          email: 'rider@geopulse.local',
          channel_data: {
            '830f4a9a-88ef-485d-a81b-1c5cd01c6076': {
              tokens: ['ExponentPushToken[xyz]'],
            },
          },
        },
      ],
      data: expect.objectContaining({
        title: 'Voge CU525 · CRITICAL',
        body: 'Shock alarm triggered while armed',
        alertId: '99',
        deviceId: '7',
        channelId: 'critical-alarms',
        priority: 'high',
      }),
    });
  });

  it('returns workflowRunId for test push when enabled and tokens exist', async () => {
    const svc = new KnockService(
      makeConfig({
        KNOCK_SECRET_API_KEY: 'sk_test_123',
        KNOCK_EXPO_CHANNEL_ID: '830f4a9a-88ef-485d-a81b-1c5cd01c6076',
        KNOCK_ALERT_WORKFLOW_KEY: 'vehicle-alert',
      }),
    );

    const res = await svc.triggerTestPush(sampleUser, ['ExponentPushToken[xyz]']);
    expect(res).toEqual({
      ok: true,
      provider: 'knock',
      workflowRunId: 'wf_run_123',
    });
  });
});
