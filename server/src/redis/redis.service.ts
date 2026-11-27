import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { EnvConfig } from '../config/env.schema.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redisUrl: string;
  public readonly client: Redis;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.redisUrl = config.get('REDIS_URL', { infer: true });
    this.client = new Redis(this.redisUrl, { maxRetriesPerRequest: null, lazyConnect: false });
    this.client.on('error', (err: Error) => this.logger.error('Redis error', err.message));
  }

  createBlockingClient(): Redis {
    return new Redis(this.redisUrl, { maxRetriesPerRequest: null });
  }

  async onModuleDestroy() {
    await this.client.quit();
  }
}
