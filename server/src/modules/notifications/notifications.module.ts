import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { RealtimeGateway } from './realtime.gateway.js';

@Module({
  imports: [MailModule],
  controllers: [NotificationsController],
  providers: [RealtimeGateway, NotificationsService],
  exports: [NotificationsService, RealtimeGateway],
})
export class NotificationsModule {}
