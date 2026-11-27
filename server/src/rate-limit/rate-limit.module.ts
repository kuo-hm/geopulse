import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { EnvConfig } from '../config/env.schema.js';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        throttlers: [{ ttl: 60_000, limit: config.get('THROTTLE_LIMIT', { infer: true }) }],
        getTracker: (req: Record<string, any>) =>
          req.user?.id ? `user:${req.user.id}` : `ip:${req.ip ?? 'unknown'}`,
      }),
    }),
  ],
  providers: [
    ThrottlerGuard,
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
  ],
})
export class RateLimitModule {}
