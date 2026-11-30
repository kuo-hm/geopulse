import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceGeofences } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';

@Injectable()
export class UnbindGeofenceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, geofenceId: number): Promise<void> {
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    await this.db
      .delete(deviceGeofences)
      .where(
        and(eq(deviceGeofences.deviceId, deviceId), eq(deviceGeofences.geofenceId, geofenceId)),
      );
  }
}
