import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { closeRing } from '../../../common/geo.js';
import type { Database } from '../../../db/database.js';
import { geofences } from '../../../db/schema.js';
import type { CreateGeofenceInput } from '../geofences.schemas.js';

@Injectable()
export class CreateGeofenceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(input: CreateGeofenceInput) {
    const user = this.authContext.requireUser();
    const [created] = await this.db
      .insert(geofences)
      .values({
        userId: user.id,
        name: input.name,
        fenceType: input.fenceType,
        centerLat: input.fenceType === 'circle' ? input.centerLat : null,
        centerLon: input.fenceType === 'circle' ? input.centerLon : null,
        radiusM: input.fenceType === 'circle' ? input.radiusM : null,
        polygonCoords: input.fenceType === 'polygon' ? closeRing(input.polygonCoords) : null,
        alertOnEnter: input.alertOnEnter,
        alertOnExit: input.alertOnExit,
        active: input.active,
      })
      .returning();
    return created;
  }
}
