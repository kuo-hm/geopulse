import { Module } from '@nestjs/common';
import { DevicesModule } from '../devices/devices.module.js';
import { GeofencesController } from './geofences.controller.js';
import { BindGeofenceUseCase } from './use-cases/bind-geofence.use-case.js';
import { CreateGeofenceUseCase } from './use-cases/create-geofence.use-case.js';
import { DeleteGeofenceUseCase } from './use-cases/delete-geofence.use-case.js';
import { EvaluateDeviceGeofencesUseCase } from './use-cases/evaluate-device-geofences.use-case.js';
import { ListGeofencesUseCase } from './use-cases/list-geofences.use-case.js';
import { UnbindGeofenceUseCase } from './use-cases/unbind-geofence.use-case.js';
import { UpdateGeofenceUseCase } from './use-cases/update-geofence.use-case.js';

@Module({
  imports: [DevicesModule],
  controllers: [GeofencesController],
  providers: [
    ListGeofencesUseCase,
    CreateGeofenceUseCase,
    UpdateGeofenceUseCase,
    DeleteGeofenceUseCase,
    BindGeofenceUseCase,
    UnbindGeofenceUseCase,
    EvaluateDeviceGeofencesUseCase,
  ],
  exports: [EvaluateDeviceGeofencesUseCase],
})
export class GeofencesModule {}
