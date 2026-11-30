import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { alerts } from '../../../db/schema.js';

export interface ListAlertsOptions {
  deviceId?: number;
  unacknowledgedOnly?: boolean;
  limit: number;
  after?: number;
}

@Injectable()
export class ListAlertsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(opts: ListAlertsOptions) {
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
}
