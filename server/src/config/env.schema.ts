import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  DATABASE_URL: z.string().min(1).default('postgresql://geopulse:geopulse_secret@localhost:5432/geopulse'),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(32).default('geopulse-super-secret-jwt-key-at-least-32-bytes-long-2026'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('noreply@geopulse.local'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:8080/api/auth/google/callback'),
  APP_URL: z.string().default('http://localhost:8080'),
  CORS_ORIGINS: z.string().optional().default(''),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),
  OBSERVE_APP_KEY: z.string().optional().default(''),
  OBSERVE_APP_SECRET: z.string().optional().default(''),
  KNOCK_SECRET_API_KEY: z.string().optional().default(''),
  KNOCK_EXPO_CHANNEL_ID: z.string().optional().default(''),
  KNOCK_ALERT_WORKFLOW_KEY: z.string().optional().default('vehicle-alert'),
});

export type EnvConfig = z.infer<typeof envSchema>;
