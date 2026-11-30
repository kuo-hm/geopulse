import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../../db/database.js';
import { alerts, type Alert, type Device } from '../../../db/schema.js';
import { DispatchAlertUseCase } from '../../notifications/use-cases/dispatch-alert.use-case.js';

export interface CreateAlertInput {
  type: string;
  severity: 'info' | 'warning' | 'critical';
  lat: number | null;
  lon: number | null;
  speedKmh: number | null;
  message: string;
  recordedAt: Date;
}

@Injectable()
export class CreateAndDispatchAlertUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly dispatchAlert: DispatchAlertUseCase,
  ) {}

  async execute(device: Device, input: CreateAlertInput): Promise<Alert> {
    const [alert] = await this.db
      .insert(alerts)
      .values({
        deviceId: device.id,
        userId: device.ownerId,
        type: input.type,
        severity: input.severity,
        lat: input.lat,
        lon: input.lon,
        speedKmh: input.speedKmh,
        message: input.message,
        recordedAt: input.recordedAt,
      })
      .returning();
    await this.dispatchAlert.execute(device, alert);
    return alert;
  }
}
