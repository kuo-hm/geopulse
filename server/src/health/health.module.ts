import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { RedisModule } from '../redis/redis.module.js';
import { HealthController, InfraHealthIndicator } from './health.controller.js';

@Module({
  imports: [TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 2000 }), RedisModule],
  controllers: [HealthController],
  providers: [InfraHealthIndicator],
})
export class HealthModule {}
