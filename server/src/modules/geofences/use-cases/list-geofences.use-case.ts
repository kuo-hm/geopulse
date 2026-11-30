import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { geofences } from '../../../db/schema.js';

@Injectable()
export class ListGeofencesUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  execute() {
    const user = this.authContext.requireUser();
    return this.db
      .select()
      .from(geofences)
      .where(eq(geofences.userId, user.id))
      .orderBy(desc(geofences.id));
  }
}
