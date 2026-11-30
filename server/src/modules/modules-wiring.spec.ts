import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { MailModule } from '../mail/mail.module.js';
import { MailService } from '../mail/mail.service.js';
import { RedisModule } from '../redis/redis.module.js';
import { RedisService } from '../redis/redis.service.js';
import { AlertsController } from './alerts/alerts.controller.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { AuthGoogleController } from './auth/auth-google.controller.js';
import { AuthProfileController } from './auth/auth-profile.controller.js';
import { AuthVerificationController } from './auth/auth-verification.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { CommandsController } from './commands/commands.controller.js';
import { CommandsModule } from './commands/commands.module.js';
import { DeviceFuelController } from './devices/device-fuel.controller.js';
import { DeviceSharesController } from './devices/device-shares.controller.js';
import { DevicesController } from './devices/devices.controller.js';
import { DevicesModule } from './devices/devices.module.js';
import { ShareController } from './devices/share.controller.js';
import { GeofencesController } from './geofences/geofences.controller.js';
import { GeofencesModule } from './geofences/geofences.module.js';
import { IngestionModule } from './ingestion/ingestion.module.js';
import { HandleTelemetryUseCase } from './ingestion/use-cases/handle-telemetry.use-case.js';
import { MaintenanceController } from './maintenance/maintenance.controller.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ReportsController } from './reports/reports.controller.js';
import { ReportsModule } from './reports/reports.module.js';

describe('NestJS Module & Use-Case DI Wiring', () => {
  it('compiles all feature modules, controllers, and use cases without DI errors', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'test-secret-at-least-32-characters-long!!',
              APP_URL: 'http://localhost:3000',
              GOOGLE_CLIENT_ID: '',
              GOOGLE_CLIENT_SECRET: '',
              GOOGLE_CALLBACK_URL: 'http://localhost:3000/api/auth/google/callback',
              REDIS_URL: 'redis://localhost:6379',
              SMTP_HOST: '',
              SMTP_PORT: 587,
              SMTP_USER: '',
              SMTP_PASS: '',
              SMTP_FROM: 'noreply@geopulse.local',
            }),
          ],
        }),
        DrizzleModule.forRoot({ db: {} as never }),
        AuthenticationModule.forRoot({
          accessToken: { key: 'test-secret-at-least-32-characters-long!!', ttl: '15m' },
          refreshToken: { ttl: '14d' },
        }),
        AuthorizationModule.forRoot(),
        RedisModule,
        MailModule,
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
      .overrideProvider(RedisService)
      .useValue({
        client: { publish: vi.fn(), set: vi.fn(), quit: vi.fn() },
        createBlockingClient: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideProvider(MailService)
      .useValue({
        sendVerificationEmail: vi.fn(),
        sendPasswordResetEmail: vi.fn(),
        sendAlertEmail: vi.fn(),
        sendShareInviteEmail: vi.fn(),
      })
      .compile();

    expect(moduleRef.get(AuthController)).toBeDefined();
    expect(moduleRef.get(AuthVerificationController)).toBeDefined();
    expect(moduleRef.get(AuthGoogleController)).toBeDefined();
    expect(moduleRef.get(AuthProfileController)).toBeDefined();
    expect(moduleRef.get(DevicesController)).toBeDefined();
    expect(moduleRef.get(DeviceSharesController)).toBeDefined();
    expect(moduleRef.get(DeviceFuelController)).toBeDefined();
    expect(moduleRef.get(ShareController)).toBeDefined();
    expect(moduleRef.get(CommandsController)).toBeDefined();
    expect(moduleRef.get(GeofencesController)).toBeDefined();
    expect(moduleRef.get(MaintenanceController)).toBeDefined();
    expect(moduleRef.get(ReportsController)).toBeDefined();
    expect(moduleRef.get(AlertsController)).toBeDefined();
    expect(moduleRef.get(NotificationsController)).toBeDefined();
    expect(moduleRef.get(HandleTelemetryUseCase)).toBeDefined();

    await moduleRef.close();
  });
});
