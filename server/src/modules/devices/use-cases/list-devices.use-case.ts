import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceShares, devices } from '../../../db/schema.js';

@Injectable()
export class ListDevicesUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute() {
    const user = this.authContext.requireUser();
    const owned = await this.db
      .select()
      .from(devices)
      .where(eq(devices.ownerId, user.id))
      .orderBy(desc(devices.id));
    const shares = await this.db
      .select()
      .from(deviceShares)
      .where(eq(deviceShares.sharedWithUserId, user.id));

    if (shares.length === 0) {
      return owned.map((d) => ({ ...d, accessRole: 'owner' as const }));
    }

    const sharedIds = shares.map((s) => s.deviceId);
    const sharedDevices = await this.db
      .select()
      .from(devices)
      .where(inArray(devices.id, sharedIds));
    const roleMap = new Map(shares.map((s) => [s.deviceId, s.role]));

    return [
      ...owned.map((d) => ({ ...d, accessRole: 'owner' as const })),
      ...sharedDevices
        .filter((d) => d.ownerId !== user.id)
        .map((d) => ({ ...d, accessRole: roleMap.get(d.id) ?? ('viewer' as const) })),
    ];
  }
}
