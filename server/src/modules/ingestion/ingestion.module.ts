import { Module } from '@nestjs/common';
import { RedisModule } from '../../redis/redis.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { CommandsModule } from '../commands/commands.module.js';
import { GeofencesModule } from '../geofences/geofences.module.js';
import { MaintenanceModule } from '../maintenance/maintenance.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { UnregisteredTelemetryLogger } from './unregistered-telemetry.logger.js';
import { EvaluateTelemetryAlarmsUseCase } from './use-cases/evaluate-telemetry-alarms.use-case.js';
import { HandleDeviceStatusUseCase } from './use-cases/handle-device-status.use-case.js';
import { HandleStatusFrameUseCase } from './use-cases/handle-status-frame.use-case.js';
import { HandleTelemetryUseCase } from './use-cases/handle-telemetry.use-case.js';
import { RedisStreamConsumer } from './workers/redis-stream.consumer.js';

@Module({
  imports: [
    RedisModule,
    CommandsModule,
    GeofencesModule,
    MaintenanceModule,
    NotificationsModule,
    AlertsModule,
  ],
  providers: [
    UnregisteredTelemetryLogger,
    HandleDeviceStatusUseCase,
    HandleStatusFrameUseCase,
    EvaluateTelemetryAlarmsUseCase,
    HandleTelemetryUseCase,
    RedisStreamConsumer,
  ],
  exports: [HandleDeviceStatusUseCase, HandleTelemetryUseCase],
})
export class IngestionModule {}
