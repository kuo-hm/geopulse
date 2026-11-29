import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import {
  alerts,
  deviceShares,
  devices,
  maintenanceItems,
  maintenanceLogs,
  type Device,
  type MaintenanceItem,
} from '../../db/schema.js';
import { DevicePolicy, type DeviceWithAccess } from '../devices/device.policy.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type {
  CreateMaintenanceItemInput,
  LogMaintenanceServiceInput,
  SeedMaintenancePresetInput,
  UpdateMaintenanceItemInput,
} from './maintenance.schemas.js';
import { computeMaintenanceStatus, VOGE_CU525_PRESETS } from './voge-cu525-presets.js';

export type EnrichedMaintenanceItem = MaintenanceItem & ReturnType<typeof computeMaintenanceStatus>;

const STATUS_RANK = {
  overdue: 0,
  due_soon: 1,
  ok: 2,
  unconfigured: 3,
} as const;

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly authorization: AuthorizationService,
    private readonly notifications: NotificationsService,
  ) {}

  private async resolveDeviceWithAction(
    deviceId: number,
    action: 'read' | 'update',
  ): Promise<DeviceWithAccess> {
    const user = this.authContext.requireUser();
    const [device] = await this.db.select().from(devices).where(eq(devices.id, deviceId));
    if (!device) throw new NotFoundException('Device not found');

    let accessRole: 'owner' | 'viewer' | 'controller' | undefined =
      device.ownerId === user.id ? 'owner' : undefined;
    if (!accessRole) {
      const [share] = await this.db
        .select()
        .from(deviceShares)
        .where(and(eq(deviceShares.deviceId, deviceId), eq(deviceShares.sharedWithUserId, user.id)));
      accessRole = share?.role;
    }

    const withAccess: DeviceWithAccess = { ...device, accessRole };
    await this.authorization.authorize(DevicePolicy, action, withAccess);
    return withAccess;
  }

  private enrichAndSort(items: MaintenanceItem[], odometerKm: number): EnrichedMaintenanceItem[] {
    const now = new Date();
    return items
      .map((item) => ({
        ...item,
        ...computeMaintenanceStatus(item, odometerKm, now),
      }))
      .sort((a, b) => {
        if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
        const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
        if (rankDiff !== 0) return rankDiff;
        if (a.progressPct !== b.progressPct) return b.progressPct - a.progressPct;
        return a.id - b.id;
      });
  }

  async list(deviceId: number) {
    const device = await this.resolveDeviceWithAction(deviceId, 'read');
    const rawItems = await this.db
      .select()
      .from(maintenanceItems)
      .where(eq(maintenanceItems.deviceId, deviceId));

    const items = this.enrichAndSort(rawItems, device.odometerKm);
    const enabledItems = items.filter((i) => i.enabled);

    return {
      deviceId: device.id,
      odometerKm: Number(device.odometerKm.toFixed(1)),
      overdueCount: enabledItems.filter((i) => i.status === 'overdue').length,
      dueSoonCount: enabledItems.filter((i) => i.status === 'due_soon').length,
      okCount: enabledItems.filter((i) => i.status === 'ok').length,
      unconfiguredCount: enabledItems.filter((i) => i.status === 'unconfigured').length,
      items,
    };
  }

  async seedPreset(deviceId: number, input: SeedMaintenancePresetInput) {
    const device = await this.resolveDeviceWithAction(deviceId, 'update');
    const templates = VOGE_CU525_PRESETS[input.profile];

    const existing = await this.db
      .select()
      .from(maintenanceItems)
      .where(eq(maintenanceItems.deviceId, deviceId));
    const existingKeys = new Set(existing.map((e) => e.key));

    // If switching between belt and chain, disable the opposite drivetrain item(s) if unlogged
    const oppositeKeys =
      input.profile === 'voge_cu525_belt'
        ? ['drive_chain_lube', 'drive_chain_replace']
        : ['drive_belt'];
    for (const oppKey of oppositeKeys) {
      const opp = existing.find((e) => e.key === oppKey);
      if (opp && opp.enabled) {
        await this.db
          .update(maintenanceItems)
          .set({ enabled: false, updatedAt: new Date() })
          .where(eq(maintenanceItems.id, opp.id));
      }
    }

    // Re-enable matching drivetrain items if they already exist
    for (const tpl of templates) {
      const match = existing.find((e) => e.key === tpl.key);
      if (match && !match.enabled) {
        await this.db
          .update(maintenanceItems)
          .set({ enabled: true, updatedAt: new Date() })
          .where(eq(maintenanceItems.id, match.id));
      }
    }

    const toInsert = templates.filter((tpl) => !existingKeys.has(tpl.key));
    if (toInsert.length > 0) {
      await this.db.insert(maintenanceItems).values(
        toInsert.map((tpl) => ({
          deviceId: device.id,
          key: tpl.key,
          name: tpl.name,
          category: tpl.category,
          intervalKm: tpl.intervalKm,
          intervalMonths: tpl.intervalMonths,
          warnBeforeKm: tpl.warnBeforeKm,
          warnBeforeDays: tpl.warnBeforeDays,
          notes: tpl.notes,
        })),
      );
    }

    return this.list(deviceId);
  }

  async create(deviceId: number, input: CreateMaintenanceItemInput) {
    const device = await this.resolveDeviceWithAction(deviceId, 'update');
    if (input.intervalKm == null && input.intervalMonths == null) {
      throw new BadRequestException('Provide at least intervalKm or intervalMonths');
    }

    const slug =
      input.key ??
      `custom_${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 40)}_${Date.now().toString(36)}`;

    const [created] = await this.db
      .insert(maintenanceItems)
      .values({
        deviceId: device.id,
        key: slug,
        name: input.name,
        category: input.category,
        intervalKm: input.intervalKm ?? null,
        intervalMonths: input.intervalMonths ?? null,
        warnBeforeKm: input.warnBeforeKm,
        warnBeforeDays: input.warnBeforeDays,
        lastServiceKm: input.lastServiceKm ?? null,
        lastServiceAt: input.lastServiceAt ? new Date(input.lastServiceAt) : null,
        notes: input.notes ?? null,
        enabled: input.enabled,
      })
      .returning();

    return {
      ...created,
      ...computeMaintenanceStatus(created, device.odometerKm),
    };
  }

  async update(deviceId: number, itemId: number, input: UpdateMaintenanceItemInput) {
    const device = await this.resolveDeviceWithAction(deviceId, 'update');
    const [existing] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!existing) throw new NotFoundException('Maintenance item not found');

    const [updated] = await this.db
      .update(maintenanceItems)
      .set({
        name: input.name ?? existing.name,
        category: input.category ?? existing.category,
        intervalKm: input.intervalKm !== undefined ? input.intervalKm : existing.intervalKm,
        intervalMonths: input.intervalMonths !== undefined ? input.intervalMonths : existing.intervalMonths,
        warnBeforeKm: input.warnBeforeKm ?? existing.warnBeforeKm,
        warnBeforeDays: input.warnBeforeDays ?? existing.warnBeforeDays,
        lastServiceKm: input.lastServiceKm !== undefined ? input.lastServiceKm : existing.lastServiceKm,
        lastServiceAt:
          input.lastServiceAt !== undefined
            ? input.lastServiceAt
              ? new Date(input.lastServiceAt)
              : null
            : existing.lastServiceAt,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        enabled: input.enabled ?? existing.enabled,
        alertState:
          input.lastServiceKm !== undefined ||
          input.lastServiceAt !== undefined ||
          input.intervalKm !== undefined ||
          input.intervalMonths !== undefined
            ? 'ok'
            : existing.alertState,
        updatedAt: new Date(),
      })
      .where(eq(maintenanceItems.id, itemId))
      .returning();

    return {
      ...updated,
      ...computeMaintenanceStatus(updated, device.odometerKm),
    };
  }

  async remove(deviceId: number, itemId: number) {
    await this.resolveDeviceWithAction(deviceId, 'update');
    const [existing] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!existing) throw new NotFoundException('Maintenance item not found');

    await this.db.delete(maintenanceItems).where(eq(maintenanceItems.id, itemId));
  }

  async logService(deviceId: number, itemId: number, input: LogMaintenanceServiceInput) {
    const device = await this.resolveDeviceWithAction(deviceId, 'update');
    const [item] = await this.db
      .select()
      .from(maintenanceItems)
      .where(and(eq(maintenanceItems.id, itemId), eq(maintenanceItems.deviceId, deviceId)));
    if (!item) throw new NotFoundException('Maintenance item not found');

    const serviceAt = input.serviceAt ? new Date(input.serviceAt) : new Date();
    const serviceKm = Number(input.serviceKm.toFixed(1));

    const [log] = await this.db
      .insert(maintenanceLogs)
      .values({
        itemId: item.id,
        deviceId: device.id,
        serviceKm,
        serviceAt,
        cost: input.cost ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    const shouldAdvanceLast =
      item.lastServiceKm == null ||
      serviceKm >= item.lastServiceKm ||
      (item.lastServiceAt != null && serviceAt.getTime() >= new Date(item.lastServiceAt).getTime());

    const [updated] = shouldAdvanceLast
      ? await this.db
          .update(maintenanceItems)
          .set({
            lastServiceKm: serviceKm,
            lastServiceAt: serviceAt,
            alertState: 'ok',
            updatedAt: new Date(),
          })
          .where(eq(maintenanceItems.id, item.id))
          .returning()
      : [item];

    return {
      log,
      item: {
        ...updated,
        ...computeMaintenanceStatus(updated, device.odometerKm),
      },
    };
  }

  async listLogs(deviceId: number, limit = 30) {
    await this.resolveDeviceWithAction(deviceId, 'read');
    const clamped = Math.max(1, Math.min(100, limit));
    const rows = await this.db
      .select({
        id: maintenanceLogs.id,
        itemId: maintenanceLogs.itemId,
        deviceId: maintenanceLogs.deviceId,
        itemName: maintenanceItems.name,
        category: maintenanceItems.category,
        serviceKm: maintenanceLogs.serviceKm,
        serviceAt: maintenanceLogs.serviceAt,
        cost: maintenanceLogs.cost,
        notes: maintenanceLogs.notes,
        createdAt: maintenanceLogs.createdAt,
      })
      .from(maintenanceLogs)
      .innerJoin(maintenanceItems, eq(maintenanceLogs.itemId, maintenanceItems.id))
      .where(eq(maintenanceLogs.deviceId, deviceId))
      .orderBy(desc(maintenanceLogs.serviceAt), desc(maintenanceLogs.id))
      .limit(clamped);

    return rows;
  }

  async evaluateAlertsForDevice(device: Device): Promise<void> {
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

      const [alert] = await this.db
        .insert(alerts)
        .values({
          deviceId: device.id,
          userId: device.ownerId,
          type: nextAlertState === 'overdue' ? 'maintenance_overdue' : 'maintenance_due_soon',
          severity: nextAlertState === 'overdue' ? 'critical' : 'warning',
          lat: device.lastLat,
          lon: device.lastLon,
          speedKmh: device.lastSpeedKmh,
          message,
          recordedAt: now,
        })
        .returning();

      await this.notifications.dispatchAlert(device, alert);
    }
  }
}
