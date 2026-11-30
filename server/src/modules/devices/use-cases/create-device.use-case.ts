import { ConflictException, Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { isUniqueViolation, type Database } from '../../../db/database.js';
import { devices, type Device } from '../../../db/schema.js';
import type { CreateDeviceInput } from '../devices.schemas.js';

@Injectable()
export class CreateDeviceUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
  ) {}

  async execute(input: CreateDeviceInput): Promise<Device> {
    const user = this.authContext.requireUser();
    try {
      const [created] = await this.db
        .insert(devices)
        .values({
          ownerId: user.id,
          imei: input.imei,
          name: input.name,
          plateNumber: input.plateNumber ?? null,
          vehicleType: input.vehicleType,
          simNumber: input.simNumber ?? null,
          fuelLPer100Km: input.fuelLPer100Km,
          fuelPricePerLiter: input.fuelPricePerLiter,
          fuelTankCapacityL: input.fuelTankCapacityL,
          fuelProfile: input.fuelProfile,
          riderCargoKg: input.riderCargoKg,
          lowFuelThresholdPct: input.lowFuelThresholdPct,
        })
        .returning();
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Device with this IMEI is already registered');
      }
      throw error;
    }
  }
}
