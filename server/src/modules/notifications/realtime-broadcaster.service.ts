import { Injectable } from '@nestjs/common';
import type { Alert, Device } from '../../db/schema.js';
import { RealtimeGateway } from './realtime.gateway.js';

@Injectable()
export class RealtimeBroadcasterService {
  constructor(private readonly gateway: RealtimeGateway) {}

  broadcastPosition(device: Device, position: Record<string, unknown>) {
    this.gateway.emitToUser(device.ownerId, 'position', position);
    this.gateway.emitToDevice(device.id, 'position', position);
  }

  broadcastDeviceStatus(
    ownerId: number,
    deviceId: number,
    imei: string,
    status: 'online' | 'offline',
  ) {
    const payload = { deviceId, imei, status, timestamp: new Date().toISOString() };
    this.gateway.emitToUser(ownerId, 'device_status', payload);
    this.gateway.emitToDevice(deviceId, 'device_status', payload);
  }

  broadcastDeviceData(
    ownerId: number,
    deviceId: number,
    imei: string,
    frameType: string,
    rawPayload: string,
  ) {
    const payload = {
      deviceId,
      imei,
      frameType,
      rawPayload,
      receivedAt: new Date().toISOString(),
    };
    this.gateway.emitToUser(ownerId, 'device_data', payload);
    this.gateway.emitToDevice(deviceId, 'device_data', payload);
  }

  broadcastCommandResult(
    ownerId: number,
    deviceId: number,
    commandId: number,
    status: string,
    errorMsg?: string | null,
    responsePayload?: string | null,
  ) {
    const payload = {
      commandId,
      deviceId,
      status,
      errorMsg: errorMsg || undefined,
      responsePayload: responsePayload || undefined,
      timestamp: new Date().toISOString(),
    };
    this.gateway.emitToUser(ownerId, 'command_result', payload);
    this.gateway.emitToDevice(deviceId, 'command_result', payload);
  }

  broadcastDeviceSettings(device: Device) {
    const payload = {
      deviceId: device.id,
      activePreset: device.activePreset,
      reportIntervalS: device.reportIntervalS,
      sleepMode: device.sleepMode,
      angleUploadDeg: device.angleUploadDeg,
      shockSensitivity: device.shockSensitivity,
      moveRadiusM: device.moveRadiusM,
      overspeedKmh: device.overspeedKmh,
      distanceTrackingM: device.distanceTrackingM,
      lowVoltageAlarmV: device.lowVoltageAlarmV,
      timezoneOffset: device.timezoneOffset,
      externalVoltageV: device.externalVoltageV,
      externalPowerConnected: device.externalPowerConnected,
      lastStatusRaw: device.lastStatusRaw,
      lastStatusAt: device.lastStatusAt,
      settingsSyncedAt: device.settingsSyncedAt,
      fuelProfile: device.fuelProfile,
      riderCargoKg: device.riderCargoKg,
      fuelRemainingL: device.fuelRemainingL,
      fuelTankCapacityL: device.fuelTankCapacityL,
      fuelLPer100Km: device.fuelLPer100Km,
      fuelPricePerLiter: device.fuelPricePerLiter,
      fuelPct: device.fuelPct,
      lowFuelThresholdPct: device.lowFuelThresholdPct,
      lowFuelAlertState: device.lowFuelAlertState,
      odometerKm: device.odometerKm,
    };
    this.gateway.emitToUser(device.ownerId, 'device_settings', payload);
    this.gateway.emitToDevice(device.id, 'device_settings', payload);
  }

  broadcastAlert(device: Device, alert: Alert) {
    this.gateway.emitToUser(device.ownerId, 'alert', alert);
    this.gateway.emitToDevice(device.id, 'alert', alert);
  }
}
