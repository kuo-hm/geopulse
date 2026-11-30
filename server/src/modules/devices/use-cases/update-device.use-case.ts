import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices, type Device } from '../../../db/schema.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { VEHICLE_FUEL_PRESETS } from '../../reports/domain/fuel-model.js';
import { DeviceAccessService } from '../device-access.service.js';
import type { UpdateDeviceInput } from '../devices.schemas.js';

@Injectable()
export class UpdateDeviceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(deviceId: number, input: UpdateDeviceInput): Promise<Device> {
    await this.deviceAccess.findAccessible(deviceId, 'manage');
    const patch: Partial<typeof devices.$inferInsert> = {
      ...input,
      ...(input.odometerKm !== undefined ? { odometerKm: Number(input.odometerKm.toFixed(1)) } : {}),
    };
    if (input.fuelProfile && input.fuelProfile !== 'custom') {
      const spec = VEHICLE_FUEL_PRESETS[input.fuelProfile];
      if (input.fuelTankCapacityL === undefined) patch.fuelTankCapacityL = spec.tankCapacityL;
      if (input.fuelLPer100Km === undefined) patch.fuelLPer100Km = spec.baseLPer100Km;
    }
    const [updated] = await this.db
      .update(devices)
      .set(patch)
      .where(eq(devices.id, deviceId))
      .returning();
    if (!updated) throw new NotFoundException('Device not found');
    this.broadcaster.broadcastDeviceSettings(updated);
    return updated;
  }
}
