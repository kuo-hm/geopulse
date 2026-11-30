import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { SweepCommandTimeoutsUseCase } from '../use-cases/sweep-command-timeouts.use-case.js';

@Injectable()
export class CommandTimeoutSweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CommandTimeoutSweeper.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly sweepTimeouts: SweepCommandTimeoutsUseCase) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.sweepTimer = setInterval(() => {
      void this.sweepTimeouts.execute().catch((err: unknown) => {
        this.logger.warn('Command timeout sweep error', { error: String(err) });
      });
    }, 15_000);
  }

  onModuleDestroy() {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }
}
