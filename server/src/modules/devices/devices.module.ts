import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { DevicePolicy } from './device.policy.js';
import { DevicesController, ShareController } from './devices.controller.js';
import { DevicesService } from './devices.service.js';

@Module({
  imports: [MailModule, NotificationsModule],
  controllers: [DevicesController, ShareController],
  providers: [DevicePolicy, DevicesService],
  exports: [DevicesService, DevicePolicy],
})
export class DevicesModule {}
