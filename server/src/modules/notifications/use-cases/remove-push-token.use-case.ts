import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens, users } from '../../../db/schema.js';
import { KnockService } from '../knock.service.js';

@Injectable()
export class RemovePushTokenUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly knock: KnockService,
  ) {}

  async execute(userId: number, id: number): Promise<void> {
    await this.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.id, id), eq(pushTokens.userId, userId)));
    await this.syncKnockTokens(userId);
  }

  async executeByToken(userId: number, token: string): Promise<void> {
    await this.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.token, token), eq(pushTokens.userId, userId)));
    await this.syncKnockTokens(userId);
  }

  private async syncKnockTokens(userId: number): Promise<void> {
    if (!this.knock.isEnabled()) return;
    const [[user], remainingTokens] = await Promise.all([
      this.db.select().from(users).where(eq(users.id, userId)),
      this.db.select().from(pushTokens).where(eq(pushTokens.userId, userId)),
    ]);
    if (user) {
      const expoTokens = remainingTokens.filter((t) => t.provider === 'expo').map((t) => t.token);
      await this.knock.syncUserPushTokens(user, expoTokens);
    }
  }
}
