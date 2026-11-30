import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { pushTokens } from '../../../db/schema.js';

@Injectable()
export class RemovePushTokenUseCase {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async execute(userId: number, id: number): Promise<void> {
    await this.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.id, id), eq(pushTokens.userId, userId)));
  }
}
