import { Injectable } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';
import { CHANNEL_COMMANDS } from './domain/command-protocol.js';

export interface GatewayCommandEnvelope {
  commandId: number;
  imei: string;
  commandType: string;
  rawCommand: string;
  params?: Record<string, unknown>;
}

@Injectable()
export class CommandGatewayPublisher {
  constructor(private readonly redis: RedisService) {}

  publish(envelope: GatewayCommandEnvelope): Promise<number> {
    return this.redis.client.publish(CHANNEL_COMMANDS, JSON.stringify(envelope));
  }
}
