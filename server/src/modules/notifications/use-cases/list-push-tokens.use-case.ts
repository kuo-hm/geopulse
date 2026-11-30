import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens } from '../../../db/schema.js';

@Injectable()
export class ListPushTokensUseCase {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  execute(userId: number) {
    return this.db.select().from(pushTokens).where(eq(pushTokens.userId, userId));
  }
}
