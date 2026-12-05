import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens, users } from '../../../db/schema.js';
import { KnockService } from '../knock.service.js';
import type { RegisterPushTokenInput } from '../notifications.schemas.js';

@Injectable()
export class RegisterPushTokenUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly knock: KnockService,
  ) {}

  async execute(userId: number, input: RegisterPushTokenInput) {
    const [saved] = await this.db
      .insert(pushTokens)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: pushTokens.token,
        set: { userId, platform: input.platform, provider: input.provider },
      })
      .returning();

    if (this.knock.isEnabled()) {
      const [[user], userTokens] = await Promise.all([
        this.db.select().from(users).where(eq(users.id, userId)),
        this.db.select().from(pushTokens).where(eq(pushTokens.userId, userId)),
      ]);
      if (user) {
        const expoTokens = userTokens.filter((t) => t.provider === 'expo').map((t) => t.token);
        await this.knock.syncUserPushTokens(user, expoTokens);
      }
    }

    return saved;
  }
}
