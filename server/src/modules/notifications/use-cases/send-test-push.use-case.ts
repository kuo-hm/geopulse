import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens, type User } from '../../../db/schema.js';
import { KnockService, type KnockTestPushResult } from '../knock.service.js';

@Injectable()
export class SendTestPushUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly knock: KnockService,
  ) {}

  async execute(user: User): Promise<KnockTestPushResult> {
    const tokens = await this.db
      .select()
      .from(pushTokens)
      .where(eq(pushTokens.userId, user.id));
    const expoTokens = tokens.filter((t) => t.provider === 'expo').map((t) => t.token);
    return this.knock.triggerTestPush(user, expoTokens);
  }
}
