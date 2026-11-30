import { Module } from '@nestjs/common';
import { RedisModule } from '../../redis/redis.module.js';
import { DevicesModule } from '../devices/devices.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CommandGatewayPublisher } from './command-gateway.publisher.js';
import { CommandsController } from './commands.controller.js';
import { AcknowledgeCommandUseCase } from './use-cases/acknowledge-command.use-case.js';
import { ApplyPresetUseCase } from './use-cases/apply-preset.use-case.js';
import { CancelCommandUseCase } from './use-cases/cancel-command.use-case.js';
import { FlushPendingCommandsUseCase } from './use-cases/flush-pending-commands.use-case.js';
import { HandleCommandResultUseCase } from './use-cases/handle-command-result.use-case.js';
import { ListCommandsUseCase } from './use-cases/list-commands.use-case.js';
import { RetryCommandUseCase } from './use-cases/retry-command.use-case.js';
import { SendCommandUseCase } from './use-cases/send-command.use-case.js';
import { SweepCommandTimeoutsUseCase } from './use-cases/sweep-command-timeouts.use-case.js';
import { CommandTimeoutSweeper } from './workers/command-timeout.sweeper.js';

@Module({
  imports: [DevicesModule, RedisModule, NotificationsModule],
  controllers: [CommandsController],
  providers: [
    CommandGatewayPublisher,
    SendCommandUseCase,
    CancelCommandUseCase,
    RetryCommandUseCase,
    ApplyPresetUseCase,
    ListCommandsUseCase,
    FlushPendingCommandsUseCase,
    SweepCommandTimeoutsUseCase,
    AcknowledgeCommandUseCase,
    HandleCommandResultUseCase,
    CommandTimeoutSweeper,
  ],
  exports: [
    FlushPendingCommandsUseCase,
    AcknowledgeCommandUseCase,
    HandleCommandResultUseCase,
  ],
})
export class CommandsModule {}
