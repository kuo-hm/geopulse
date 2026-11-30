import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { alerts } from '../../../db/schema.js';

@Injectable()
export class AcknowledgeAlertUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(alertId: number) {
    const user = this.authContext.requireUser();
    const [updated] = await this.db
      .update(alerts)
      .set({ acknowledged: true })
      .where(and(eq(alerts.id, alertId), eq(alerts.userId, user.id)))
      .returning();
    if (!updated) throw new NotFoundException('Alert not found');
    return updated;
  }
}
