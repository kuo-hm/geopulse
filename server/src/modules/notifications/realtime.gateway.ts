import { Logger } from '@nestjs/common';
import { JwtVerifier } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { parseCorsOrigins } from '../../app.config.js';
import type { EnvConfig } from '../../config/env.schema.js';

@WebSocketGateway({
  namespace: '/ws',
  cors: {
    origin: (origin, callback) => {
      const allowed = parseCorsOrigins(process.env.CORS_ORIGINS);
      if (allowed === true || !origin || (Array.isArray(allowed) && allowed.includes(origin.replace(/\/+$/, '')))) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`), false);
      }
    },
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly verifier: JwtVerifier;

  @WebSocketServer()
  server!: Server;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.verifier = new JwtVerifier({ key: config.get('JWT_SECRET', { infer: true }) });
  }

  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        (client.handshake.query?.token as string | undefined) ??
        client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        client.disconnect(true);
        return;
      }
      const claims = await this.verifier.verify(token);
      if (!claims?.sub) {
        client.disconnect(true);
        return;
      }
      client.data.userId = Number(claims.sub);
      await client.join(`user:${claims.sub}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug('WS client disconnected', { id: client.id });
  }

  @Can.Anyone()
  @SubscribeMessage('subscribe_device')
  async handleSubscribeDevice(client: Socket, deviceId: number) {
    if (Number.isInteger(deviceId) && deviceId > 0) {
      await client.join(`device:${deviceId}`);
      return { subscribed: deviceId };
    }
    return { subscribed: null };
  }

  emitToUser(userId: number, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToDevice(deviceId: number, event: string, payload: unknown) {
    this.server?.to(`device:${deviceId}`).emit(event, payload);
  }
}
