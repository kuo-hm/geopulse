import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AlertsController } from './alerts.controller.js';
import { AcknowledgeAlertUseCase } from './use-cases/acknowledge-alert.use-case.js';
import { AcknowledgeAllAlertsUseCase } from './use-cases/acknowledge-all-alerts.use-case.js';
import { CreateAndDispatchAlertUseCase } from './use-cases/create-and-dispatch-alert.use-case.js';
import { ListAlertsUseCase } from './use-cases/list-alerts.use-case.js';

@Module({
  imports: [NotificationsModule],
  controllers: [AlertsController],
  providers: [
    ListAlertsUseCase,
    AcknowledgeAlertUseCase,
    AcknowledgeAllAlertsUseCase,
    CreateAndDispatchAlertUseCase,
  ],
  exports: [CreateAndDispatchAlertUseCase],
})
export class AlertsModule {}
