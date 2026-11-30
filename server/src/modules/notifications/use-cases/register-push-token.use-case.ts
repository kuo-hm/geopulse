import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../../db/database.js';
import { pushTokens } from '../../../db/schema.js';
import type { RegisterPushTokenInput } from '../notifications.schemas.js';

@Injectable()
export class RegisterPushTokenUseCase {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async execute(userId: number, input: RegisterPushTokenInput) {
    const [saved] = await this.db
      .insert(pushTokens)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: pushTokens.token,
        set: { userId, platform: input.platform, provider: input.provider },
      })
      .returning();
    return saved;
  }
}
