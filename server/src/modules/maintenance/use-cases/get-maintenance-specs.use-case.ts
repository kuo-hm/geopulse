import { Injectable } from '@nestjs/common';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { resolveVehicleSpecs } from '../domain/vehicle-specs.js';

@Injectable()
export class GetMaintenanceSpecsUseCase {
  constructor(private readonly deviceAccess: DeviceAccessService) {}

  async execute(deviceId: number) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'view');
    const specs = resolveVehicleSpecs(device.fuelProfile, device.vehicleType);
    return {
      deviceId: device.id,
      ...specs,
    };
  }
}
