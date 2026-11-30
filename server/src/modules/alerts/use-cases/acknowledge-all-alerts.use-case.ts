import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { alerts } from '../../../db/schema.js';

@Injectable()
export class AcknowledgeAllAlertsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute() {
    const user = this.authContext.requireUser();
    const updated = await this.db
      .update(alerts)
      .set({ acknowledged: true })
      .where(and(eq(alerts.userId, user.id), eq(alerts.acknowledged, false)))
      .returning({ id: alerts.id });
    return { acknowledgedCount: updated.length };
  }
}
