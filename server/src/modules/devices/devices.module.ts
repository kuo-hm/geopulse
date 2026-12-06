import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { DeviceAccessService } from './device-access.service.js';
import { DeviceFuelController } from './device-fuel.controller.js';
import { DeviceSharesController } from './device-shares.controller.js';
import { DevicePolicy } from './device.policy.js';
import { DevicesController } from './devices.controller.js';
import { ShareController } from './share.controller.js';
import { CreateDeviceShareUseCase } from './use-cases/create-device-share.use-case.js';
import { CreateDeviceUseCase } from './use-cases/create-device.use-case.js';
import { DeleteDeviceShareUseCase } from './use-cases/delete-device-share.use-case.js';
import { DeleteDeviceUseCase } from './use-cases/delete-device.use-case.js';
import { GetDeviceUseCase } from './use-cases/get-device.use-case.js';
import { DeleteFuelLogUseCase } from './use-cases/delete-fuel-log.use-case.js';
import { GetPublicShareUseCase } from './use-cases/get-public-share.use-case.js';
import { ListDeviceSharesUseCase } from './use-cases/list-device-shares.use-case.js';
import { ListDevicesUseCase } from './use-cases/list-devices.use-case.js';
import { ListFuelLogsUseCase } from './use-cases/list-fuel-logs.use-case.js';
import { LogFuelUseCase } from './use-cases/log-fuel.use-case.js';
import { UpdateDeviceUseCase } from './use-cases/update-device.use-case.js';

@Module({
  imports: [MailModule, NotificationsModule],
  controllers: [
    DevicesController,
    DeviceSharesController,
    DeviceFuelController,
    ShareController,
  ],
  providers: [
    DevicePolicy,
    DeviceAccessService,
    ListDevicesUseCase,
    CreateDeviceUseCase,
    GetDeviceUseCase,
    UpdateDeviceUseCase,
    DeleteDeviceUseCase,
    LogFuelUseCase,
    ListFuelLogsUseCase,
    DeleteFuelLogUseCase,
    ListDeviceSharesUseCase,
    CreateDeviceShareUseCase,
    DeleteDeviceShareUseCase,
    GetPublicShareUseCase,
  ],
  exports: [DeviceAccessService, DevicePolicy],
})
export class DevicesModule {}
