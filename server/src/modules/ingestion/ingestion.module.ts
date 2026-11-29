import { Module } from '@nestjs/common';
import { RedisModule } from '../../redis/redis.module.js';
import { CommandsModule } from '../commands/commands.module.js';
import { GeofencesModule } from '../geofences/geofences.module.js';
import { MaintenanceModule } from '../maintenance/maintenance.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { IngestionService } from './ingestion.service.js';

@Module({
  imports: [RedisModule, CommandsModule, GeofencesModule, MaintenanceModule, NotificationsModule],
  providers: [IngestionService],
  exports: [IngestionService],
})
export class IngestionModule {}
