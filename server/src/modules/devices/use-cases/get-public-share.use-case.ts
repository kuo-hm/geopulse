import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { deviceShares, devices } from '../../../db/schema.js';

@Injectable()
export class GetPublicShareUseCase {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async execute(token: string) {
    const [share] = await this.db
      .select()
      .from(deviceShares)
      .where(eq(deviceShares.shareToken, token));
    if (!share || (share.expiresAt && share.expiresAt < new Date())) {
      throw new NotFoundException('Share link expired or invalid');
    }
    const [device] = await this.db.select().from(devices).where(eq(devices.id, share.deviceId));
    if (!device) throw new NotFoundException('Device not found');
    return {
      name: device.name,
      plateNumber: device.plateNumber,
      vehicleType: device.vehicleType,
      status: device.status,
      motionState: device.motionState,
      lastLat: device.lastLat,
      lastLon: device.lastLon,
      lastSpeedKmh: device.lastSpeedKmh,
      lastCourse: device.lastCourse,
      lastSeenAt: device.lastSeenAt,
      expiresAt: share.expiresAt,
    };
  }
}
