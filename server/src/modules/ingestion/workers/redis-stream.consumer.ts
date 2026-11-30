import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { RedisService } from '../../../redis/redis.service.js';
import { HandleCommandResultUseCase } from '../../commands/use-cases/handle-command-result.use-case.js';
import {
  CONSUMER_NAME,
  fieldsToMap,
  GROUP_NAME,
  STREAM_CMD_RESULTS,
  STREAM_STATUS,
  STREAM_TELEMETRY,
  type TelemetryPayload,
} from '../domain/telemetry.types.js';
import { HandleDeviceStatusUseCase } from '../use-cases/handle-device-status.use-case.js';
import { HandleTelemetryUseCase } from '../use-cases/handle-telemetry.use-case.js';

@Injectable()
export class RedisStreamConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisStreamConsumer.name);
  private running = false;
  private blockingRedis: Redis | null = null;

  constructor(
    private readonly redis: RedisService,
    private readonly handleDeviceStatus: HandleDeviceStatusUseCase,
    private readonly handleTelemetry: HandleTelemetryUseCase,
    private readonly handleCommandResult: HandleCommandResultUseCase,
  ) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.running = true;
    this.blockingRedis = this.redis.createBlockingClient();
    await this.ensureGroups();
    void this.consumeLoop();
  }

  async onModuleDestroy() {
    this.running = false;
    if (this.blockingRedis) {
      try {
        await this.blockingRedis.quit();
      } catch {
        this.blockingRedis.disconnect();
      }
      this.blockingRedis = null;
    }
  }

  private async ensureGroups() {
    for (const stream of [STREAM_TELEMETRY, STREAM_STATUS, STREAM_CMD_RESULTS]) {
      try {
        await this.redis.client.xgroup('CREATE', stream, GROUP_NAME, '0', 'MKSTREAM');
      } catch (err) {
        const msg = String(err);
        if (!msg.includes('BUSYGROUP')) {
          this.logger.warn('Failed creating Redis stream group', { stream, error: msg });
        }
      }
    }
  }

  private async consumeLoop() {
    while (this.running && this.blockingRedis) {
      try {
        const res = await this.blockingRedis.xreadgroup(
          'GROUP',
          GROUP_NAME,
          CONSUMER_NAME,
          'COUNT',
          50,
          'BLOCK',
          2000,
          'STREAMS',
          STREAM_STATUS,
          STREAM_TELEMETRY,
          STREAM_CMD_RESULTS,
          '>',
          '>',
          '>',
        );
        if (!res) continue;

        for (const [stream, entries] of res as Array<[string, Array<[string, string[]]>]>) {
          for (const [id, fields] of entries) {
            const map = fieldsToMap(fields);
            try {
              if (stream === STREAM_STATUS) {
                await this.handleDeviceStatus.execute(
                  map.imei,
                  map.status as 'online' | 'offline',
                );
              } else if (stream === STREAM_TELEMETRY && map.payload) {
                await this.handleTelemetry.execute(JSON.parse(map.payload) as TelemetryPayload);
              } else if (stream === STREAM_CMD_RESULTS) {
                await this.handleCommandResult.execute(map);
              }
              await this.redis.client.xack(stream, GROUP_NAME, id);
            } catch (err) {
              this.logger.error('Failed processing stream entry', {
                stream,
                id,
                error: String(err),
              });
            }
          }
        }
      } catch (err) {
        if (this.running) {
          this.logger.warn('Redis stream read error', { error: String(err) });
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }
  }
}
