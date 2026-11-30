import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceGeofences, geofences } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class BindGeofenceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, geofenceId: number) {
    const user = this.authContext.requireUser();
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    const [fence] = await this.db
      .select()
      .from(geofences)
      .where(and(eq(geofences.id, geofenceId), eq(geofences.userId, user.id)));
    if (!fence) throw new NotFoundException('Geofence not found');

    const [binding] = await this.db
      .insert(deviceGeofences)
      .values({ deviceId, geofenceId, lastState: 'unknown' })
      .onConflictDoNothing()
      .returning();
    return binding ?? { deviceId, geofenceId, lastState: 'unknown' };
  }
}
