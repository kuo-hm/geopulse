import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class DeleteDeviceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
  ) {}

  async execute(deviceId: number): Promise<void> {
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    const res = await this.db
      .delete(devices)
      .where(eq(devices.id, deviceId))
      .returning({ id: devices.id });
    if (res.length === 0) throw new NotFoundException('Device not found');
  }
}
