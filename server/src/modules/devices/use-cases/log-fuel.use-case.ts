import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices, fuelLogs } from '../../../db/schema.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import { DeviceAccessService } from '../device-access.service.js';
import type { LogFuelInput } from '../devices.schemas.js';
import { calculateFuelRefill } from '../domain/fuel-refill.js';

@Injectable()
export class LogFuelUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly deviceAccess: DeviceAccessService,
    private readonly broadcaster: RealtimeBroadcasterService,
  ) {}

  async execute(deviceId: number, input: LogFuelInput) {
    const user = this.authContext.requireUser();
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');
    const calc = calculateFuelRefill(device, input);

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        fuelRemainingL: calc.nextL,
        fuelPct: calc.nextPct,
        fuelPricePerLiter: calc.pricePerLiter,
        lowFuelAlertState: calc.nextAlertState,
      })
      .where(eq(devices.id, device.id))
      .returning();

    const [entry] = await this.db
      .insert(fuelLogs)
      .values({
        deviceId: device.id,
        userId: user.id,
        eventType: input.mode,
        litersAdded: calc.litersAdded,
        tankLevelAfterL: calc.nextL,
        pricePerLiter: calc.pricePerLiter,
        totalCost: calc.totalCost,
        odometerKm: input.odometerKm ?? device.odometerKm,
        note: input.note ?? null,
        receiptImage: input.receiptImage ?? null,
        ...(input.recordedAt ? { recordedAt: new Date(input.recordedAt) } : {}),
      })
      .returning();

    if (updatedDevice) {
      this.broadcaster.broadcastDeviceSettings(updatedDevice);
    }

    return { device: updatedDevice ?? device, log: entry };
  }
}
