import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { geofences } from '../../../db/schema.js';

@Injectable()
export class DeleteGeofenceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(id: number): Promise<void> {
    const user = this.authContext.requireUser();
    const deleted = await this.db
      .delete(geofences)
      .where(and(eq(geofences.id, id), eq(geofences.userId, user.id)))
      .returning({ id: geofences.id });
    if (deleted.length === 0) throw new NotFoundException('Geofence not found');
  }
}
