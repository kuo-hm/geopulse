import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { alerts } from '../../db/schema.js';

@Injectable()
export class AlertsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async list(opts: { deviceId?: number; unacknowledgedOnly?: boolean; limit: number; after?: number }) {
    const user = this.authContext.requireUser();
    const rows = await this.db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.userId, user.id),
          opts.deviceId ? eq(alerts.deviceId, opts.deviceId) : undefined,
          opts.unacknowledgedOnly ? eq(alerts.acknowledged, false) : undefined,
          opts.after ? lt(alerts.id, opts.after) : undefined,
        ),
      )
      .orderBy(desc(alerts.id))
      .limit(opts.limit + 1);

    const items = rows.slice(0, opts.limit);
    return {
      items,
      nextCursor: rows.length > opts.limit ? items[items.length - 1].id : null,
    };
  }

  async acknowledge(alertId: number) {
    const user = this.authContext.requireUser();
    const [updated] = await this.db
      .update(alerts)
      .set({ acknowledged: true })
      .where(and(eq(alerts.id, alertId), eq(alerts.userId, user.id)))
      .returning();
    if (!updated) throw new NotFoundException('Alert not found');
    return updated;
  }

  async acknowledgeAll() {
    const user = this.authContext.requireUser();
    const updated = await this.db
      .update(alerts)
      .set({ acknowledged: true })
      .where(and(eq(alerts.userId, user.id), eq(alerts.acknowledged, false)))
      .returning({ id: alerts.id });
    return { acknowledgedCount: updated.length };
  }
}
