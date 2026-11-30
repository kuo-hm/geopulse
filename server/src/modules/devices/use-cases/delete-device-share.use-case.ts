import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceShares } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class DeleteDeviceShareUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number, shareId: number): Promise<void> {
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    const deleted = await this.db
      .delete(deviceShares)
      .where(and(eq(deviceShares.id, shareId), eq(deviceShares.deviceId, deviceId)))
      .returning({ id: deviceShares.id });
    if (deleted.length === 0) throw new NotFoundException('Share not found');
  }
}
