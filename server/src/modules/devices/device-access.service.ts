import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { deviceShares, devices } from '../../db/schema.js';
import { DevicePolicy, type DeviceWithAccess } from './device.policy.js';

@Injectable()
export class DeviceAccessService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly authorization: AuthorizationService,
  ) {}

  async findAccessible(
    deviceId: number,
    ability: 'view' | 'control' | 'manage',
  ): Promise<DeviceWithAccess> {
    const user = this.authContext.requireUser();
    const [device] = await this.db.select().from(devices).where(eq(devices.id, deviceId));
    if (!device) throw new NotFoundException('Device not found');

    const [share] =
      device.ownerId === user.id
        ? [null]
        : await this.db
            .select()
            .from(deviceShares)
            .where(
              and(
                eq(deviceShares.deviceId, device.id),
                eq(deviceShares.sharedWithUserId, user.id),
              ),
            );

    const target: DeviceWithAccess = { device, share: share ?? null };
    await this.authorization.authorize(DevicePolicy, ability, user, target);
    return target;
  }
}
