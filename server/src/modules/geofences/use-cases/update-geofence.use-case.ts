import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { closeRing } from '../../../common/geo.js';
import type { Database } from '../../../db/database.js';
import { geofences } from '../../../db/schema.js';
import type { UpdateGeofenceInput } from '../geofences.schemas.js';

@Injectable()
export class UpdateGeofenceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(id: number, input: UpdateGeofenceInput) {
    const user = this.authContext.requireUser();
    const patch = {
      ...input,
      ...(input.polygonCoords ? { polygonCoords: closeRing(input.polygonCoords) } : {}),
    };
    const [updated] = await this.db
      .update(geofences)
      .set(patch)
      .where(and(eq(geofences.id, id), eq(geofences.userId, user.id)))
      .returning();
    if (!updated) throw new NotFoundException('Geofence not found');
    return updated;
  }
}
