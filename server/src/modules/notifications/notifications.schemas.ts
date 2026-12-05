import { z } from 'zod';

export const registerPushTokenSchema = z.object({
  platform: z.enum(['ios', 'android', 'web']),
  provider: z.enum(['fcm', 'expo', 'apns']).default('expo'),
  token: z.string().min(10).max(512),
});

export const removePushTokenByValueSchema = z.object({
  token: z.string().min(10).max(512),
});

export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
export type RemovePushTokenByValueInput = z.infer<typeof removePushTokenByValueSchema>;
