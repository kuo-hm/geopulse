import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceShares } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class ListDeviceSharesUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number) {
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    return this.db.select().from(deviceShares).where(eq(deviceShares.deviceId, deviceId));
  }
}
