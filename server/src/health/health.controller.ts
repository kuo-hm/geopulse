import { Controller, Get, Injectable } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthCheck, HealthCheckService, HealthIndicatorService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { RedisService } from '../redis/redis.service.js';

@Injectable()
export class InfraHealthIndicator {
  constructor(
    private readonly indicators: HealthIndicatorService,
    @InjectDrizzle() private readonly db: Database,
    private readonly redis: RedisService,
  ) {}

  isDatabaseHealthy(key: string) {
    return this.indicators
      .check(key)
      .attempt(async () => {
        await this.db.execute(sql`SELECT 1`);
      })
      .withTimeout('2s');
  }

  isRedisHealthy(key: string) {
    return this.indicators
      .check(key)
      .attempt(async () => {
        await this.redis.client.ping();
      })
      .withTimeout('2s');
  }
}

@Public()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly infra: InfraHealthIndicator,
  ) {}

  @Get('health')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.infra.isDatabaseHealthy('database'),
      () => this.infra.isRedisHealthy('redis'),
    ]);
  }
}
