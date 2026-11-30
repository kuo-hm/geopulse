import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../db/database.js';
import { maintenanceItems, type Device } from '../../../db/schema.js';
import { CreateAndDispatchAlertUseCase } from '../../alerts/use-cases/create-and-dispatch-alert.use-case.js';
import { computeMaintenanceStatus } from '../domain/voge-cu525-presets.js';

@Injectable()
export class EvaluateMaintenanceAlertsUseCase {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly createAlert: CreateAndDispatchAlertUseCase,
  ) {}

  async execute(device: Device): Promise<void> {
    const items = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.deviceId, device.id), eq(maintenanceItems.enabled, true)));

    if (items.length === 0) return;

    const now = new Date();
    for (const item of items) {
      const state = computeMaintenanceStatus(item, device.odometerKm, now);
      if (state.status === 'unconfigured' || state.status === 'ok') {
        if (item.alertState !== 'ok') {
          await this.db
            .update(maintenanceItems)
            .set({ alertState: 'ok', updatedAt: now })
            .where(eq(maintenanceItems.id, item.id));
        }
        continue;
      }

      const shouldFireOverdue = state.status === 'overdue' && item.alertState !== 'overdue';
      const shouldFireDueSoon = state.status === 'due_soon' && item.alertState === 'ok';
      if (!shouldFireOverdue && !shouldFireDueSoon) continue;

      const nextAlertState = state.status === 'overdue' ? 'overdue' : 'due_soon';
      await this.db
        .update(maintenanceItems)
        .set({ alertState: nextAlertState, updatedAt: now })
        .where(eq(maintenanceItems.id, item.id));

      const kmHint =
        state.remainingKm != null
          ? state.remainingKm <= 0
            ? `${Math.abs(Math.round(state.remainingKm))} km overdue`
            : `${Math.round(state.remainingKm)} km left`
          : '';
      const dayHint =
        state.remainingDays != null
          ? state.remainingDays <= 0
            ? `${Math.abs(state.remainingDays)}d overdue`
            : `${state.remainingDays}d left`
          : '';
      const detail = [kmHint, dayHint].filter(Boolean).join(' / ');

      const message =
        nextAlertState === 'overdue'
          ? `${device.name}: ${item.name} OVERDUE (${detail}) at ${Math.round(device.odometerKm)} km`
          : `${device.name}: ${item.name} due soon (${detail})`;

      await this.createAlert.execute(device, {
        type: nextAlertState === 'overdue' ? 'maintenance_overdue' : 'maintenance_due_soon',
        severity: nextAlertState === 'overdue' ? 'critical' : 'warning',
        lat: device.lastLat,
        lon: device.lastLon,
        speedKmh: device.lastSpeedKmh,
        message,
        recordedAt: now,
      });
    }
  }
}
