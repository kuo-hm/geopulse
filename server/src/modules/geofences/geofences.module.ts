import { Module } from '@nestjs/common';
import { DevicesModule } from '../devices/devices.module.js';
import { GeofencesController } from './geofences.controller.js';
import { GeofencesService } from './geofences.service.js';

@Module({
  imports: [DevicesModule],
  controllers: [GeofencesController],
  providers: [GeofencesService],
  exports: [GeofencesService],
})
export class GeofencesModule {}
