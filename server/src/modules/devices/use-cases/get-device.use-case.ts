import { Injectable } from '@nestjs/common';
import type { Device } from '../../../db/schema.js';
import { DeviceAccessService } from '../device-access.service.js';

@Injectable()
export class GetDeviceUseCase {
  constructor(private readonly deviceAccess: DeviceAccessService) {}

  async execute(deviceId: number): Promise<Device> {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'view');
    return device;
  }
}
