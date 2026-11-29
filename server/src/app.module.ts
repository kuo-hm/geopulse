import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { envSchema, type EnvConfig } from './config/env.schema.js';
import { bootstrapPostgisSchema } from './db/bootstrap-sql.js';
import { relations } from './db/relations.js';
import { HealthModule } from './health/health.module.js';
import { MailModule } from './mail/mail.module.js';
import { AlertsModule } from './modules/alerts/alerts.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CommandsModule } from './modules/commands/commands.module.js';
import { DevicesModule } from './modules/devices/devices.module.js';
import { GeofencesModule } from './modules/geofences/geofences.module.js';
import { IngestionModule } from './modules/ingestion/ingestion.module.js';
import { MaintenanceModule } from './modules/maintenance/maintenance.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { ObserveModule } from './observe.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { RedisModule } from './redis/redis.module.js';

@Module({
  imports: [
    ObserveModule.forRoot({
      enabled:
        process.env.OBSERVE_ENABLED !== 'false' &&
        Boolean(process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET),
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'geopulse-api',
      http: {
        ignore: ['/health', '/ready'],
      },
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
      validate: (raw) => envSchema.parse(raw),
    }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<EnvConfig, true>) => {
        const pool = new Pool({ connectionString: config.get('DATABASE_URL', { infer: true }) });
        await bootstrapPostgisSchema(pool);
        const db = drizzle({ client: pool, relations });
        return { db };
      },
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          ttl: '15m',
        },
        refreshToken: {
          ttl: '14d',
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,
    RedisModule,
    MailModule,
    HealthModule,
    AuthModule,
    DevicesModule,
    CommandsModule,
    GeofencesModule,
    MaintenanceModule,
    ReportsModule,
    AlertsModule,
    NotificationsModule,
    IngestionModule,
  ],
})
export class AppModule {}
