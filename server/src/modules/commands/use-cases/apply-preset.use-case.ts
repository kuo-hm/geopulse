import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { devices } from '../../../db/schema.js';
import { DeviceAccessService } from '../../devices/device-access.service.js';
import { RealtimeBroadcasterService } from '../../notifications/realtime-broadcaster.service.js';
import type { SendCommandInput } from '../commands.schemas.js';
import { TRACKER_PRESETS, type TrackerPresetKey } from '../domain/presets.js';
import { SendCommandUseCase } from './send-command.use-case.js';

@Injectable()
export class ApplyPresetUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly broadcaster: RealtimeBroadcasterService,
    private readonly sendCommand: SendCommandUseCase,
  ) {}

  async execute(deviceId: number, presetKey: TrackerPresetKey) {
    const preset = TRACKER_PRESETS[presetKey];
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'control');

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        activePreset: preset.key,
        reportIntervalS: preset.reportIntervalS,
        sleepMode: preset.sleepMode,
        angleUploadDeg: preset.angleUploadDeg,
        shockSensitivity: preset.shockSensitivity,
        lowVoltageAlarmV: preset.lowVoltageAlarmV,
        distanceTrackingM: null,
        settingsSyncedAt: null,
      })
      .where(eq(devices.id, device.id))
      .returning();

    if (updatedDevice) {
      this.broadcaster.broadcastDeviceSettings(updatedDevice);
    }

    const steps: SendCommandInput[] = [
      { commandType: 'set_interval', params: { interval: preset.intervalCode } },
      { commandType: 'set_sleep', params: { mode: preset.sleepMode } },
      { commandType: 'set_angle_upload', params: { degrees: preset.angleUploadDeg } },
      { commandType: 'set_shock_sensitivity', params: { level: String(preset.shockSensitivity) } },
      { commandType: 'set_low_voltage_alarm', params: { voltage: String(preset.lowVoltageAlarmV) } },
    ];

    const dispatched = [];
    for (let i = 0; i < steps.length; i++) {
      const result = await this.sendCommand.execute(deviceId, steps[i], { skipSettingsSync: true });
      dispatched.push(result);
      if (device.status === 'online' && i < steps.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    return {
      preset: preset.key,
      device: updatedDevice ?? device,
      commands: dispatched,
    };
  }
}
