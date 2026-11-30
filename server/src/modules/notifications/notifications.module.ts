import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { ExpoPushClient } from './expo-push.client.js';
import { NotificationsController } from './notifications.controller.js';
import { RealtimeBroadcasterService } from './realtime-broadcaster.service.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { DispatchAlertUseCase } from './use-cases/dispatch-alert.use-case.js';
import { ListPushTokensUseCase } from './use-cases/list-push-tokens.use-case.js';
import { RegisterPushTokenUseCase } from './use-cases/register-push-token.use-case.js';
import { RemovePushTokenUseCase } from './use-cases/remove-push-token.use-case.js';

@Module({
  imports: [MailModule],
  controllers: [NotificationsController],
  providers: [
    RealtimeGateway,
    RealtimeBroadcasterService,
    ExpoPushClient,
    DispatchAlertUseCase,
    RegisterPushTokenUseCase,
    ListPushTokensUseCase,
    RemovePushTokenUseCase,
  ],
  exports: [RealtimeBroadcasterService, DispatchAlertUseCase, RealtimeGateway],
})
export class NotificationsModule {}
