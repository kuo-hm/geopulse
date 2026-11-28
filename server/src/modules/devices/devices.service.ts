import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { ConfigService } from '@nestjs/config';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { EnvConfig } from '../../config/env.schema.js';
import { isUniqueViolation, type Database } from '../../db/database.js';
import { deviceShares, devices, fuelLogs, users, type Device } from '../../db/schema.js';
import { MailService } from '../../mail/mail.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { VEHICLE_FUEL_PRESETS } from '../reports/fuel-model.js';
import { DevicePolicy, type DeviceWithAccess } from './device.policy.js';
import type {
  CreateDeviceInput,
  CreateShareInput,
  LogFuelInput,
  UpdateDeviceInput,
} from './devices.schemas.js';

@Injectable()
export class DevicesService {
  private readonly appUrl: string;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly authorization: AuthorizationService,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  async list() {
    const user = this.authContext.requireUser();
    const owned = await this.db.select().from(devices).where(eq(devices.ownerId, user.id)).orderBy(desc(devices.id));
    const shares = await this.db
      .select()
      .from(deviceShares)
      .where(eq(deviceShares.sharedWithUserId, user.id));

    if (shares.length === 0) {
      return owned.map((d) => ({ ...d, accessRole: 'owner' as const }));
    }

    const sharedIds = shares.map((s) => s.deviceId);
    const sharedDevices = await this.db.select().from(devices).where(inArray(devices.id, sharedIds));
    const roleMap = new Map(shares.map((s) => [s.deviceId, s.role]));

    const combined = [
      ...owned.map((d) => ({ ...d, accessRole: 'owner' as const })),
      ...sharedDevices
        .filter((d) => d.ownerId !== user.id)
        .map((d) => ({ ...d, accessRole: roleMap.get(d.id) ?? ('viewer' as const) })),
    ];
    return combined;
  }

  async create(input: CreateDeviceInput): Promise<Device> {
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

  async findAccessible(deviceId: number, ability: 'view' | 'control' | 'manage'): Promise<DeviceWithAccess> {
    const user = this.authContext.requireUser();
    const [device] = await this.db.select().from(devices).where(eq(devices.id, deviceId));
    if (!device) throw new NotFoundException('Device not found');

    const [share] =
      device.ownerId === user.id
        ? [null]
        : await this.db
            .select()
            .from(deviceShares)
            .where(and(eq(deviceShares.deviceId, device.id), eq(deviceShares.sharedWithUserId, user.id)));

    const target: DeviceWithAccess = { device, share: share ?? null };
    await this.authorization.authorize(DevicePolicy, ability, user, target);
    return target;
  }

  async getOne(deviceId: number): Promise<Device> {
    const { device } = await this.findAccessible(deviceId, 'view');
    return device;
  }

  async update(deviceId: number, input: UpdateDeviceInput): Promise<Device> {
    await this.findAccessible(deviceId, 'manage');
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
    this.notifications.broadcastDeviceSettings(updated);
    return updated;
  }

  async logFuel(deviceId: number, input: LogFuelInput) {
    const user = this.authContext.requireUser();
    const { device } = await this.findAccessible(deviceId, 'control');
    const capacity = device.fuelTankCapacityL > 0 ? device.fuelTankCapacityL : 15.0;
    const prevL = device.fuelRemainingL ?? ((device.fuelPct ?? 0) / 100) * capacity;

    let nextL = prevL;
    let litersAdded = 0;

    if (input.mode === 'full_tank') {
      nextL = capacity;
      litersAdded = Math.max(0, Number((capacity - prevL).toFixed(2)));
    } else if (input.mode === 'add_liters') {
      if (input.liters == null || input.liters <= 0) {
        throw new BadRequestException('Provide positive liters to add');
      }
      litersAdded = Number(input.liters.toFixed(2));
      nextL = Math.min(capacity, prevL + litersAdded);
    } else if (input.mode === 'set_level') {
      if (input.liters != null) {
        nextL = Math.min(capacity, Math.max(0, input.liters));
      } else if (input.percent != null) {
        nextL = Math.min(capacity, Math.max(0, (input.percent / 100) * capacity));
      } else {
        throw new BadRequestException('Provide liters or percent for set_level');
      }
      litersAdded = Number(Math.max(0, nextL - prevL).toFixed(2));
    }

    nextL = Number(nextL.toFixed(2));
    const nextPct = Math.max(0, Math.min(100, Math.round((nextL / capacity) * 100)));
    const pricePerLiter = input.pricePerLiter ?? device.fuelPricePerLiter;
    const totalCost =
      litersAdded > 0 ? Number((litersAdded * pricePerLiter).toFixed(2)) : null;

    const criticalThreshold = Math.min(10, Math.floor(device.lowFuelThresholdPct / 2));
    const nextAlertState: 'ok' | 'low' | 'critical' =
      nextPct <= criticalThreshold
        ? 'critical'
        : nextPct <= device.lowFuelThresholdPct
          ? 'low'
          : 'ok';

    const [updatedDevice] = await this.db
      .update(devices)
      .set({
        fuelRemainingL: nextL,
        fuelPct: nextPct,
        fuelPricePerLiter: pricePerLiter,
        lowFuelAlertState: nextAlertState,
      })
      .where(eq(devices.id, device.id))
      .returning();

    const [entry] = await this.db
      .insert(fuelLogs)
      .values({
        deviceId: device.id,
        userId: user.id,
        eventType: input.mode,
        litersAdded,
        tankLevelAfterL: nextL,
        pricePerLiter,
        totalCost,
        odometerKm: device.odometerKm,
        note: input.note ?? null,
      })
      .returning();

    if (updatedDevice) {
      this.notifications.broadcastDeviceSettings(updatedDevice);
    }

    return { device: updatedDevice ?? device, log: entry };
  }

  async listFuelLogs(deviceId: number, limit = 30) {
    await this.findAccessible(deviceId, 'view');
    const items = await this.db
      .select()
      .from(fuelLogs)
      .where(eq(fuelLogs.deviceId, deviceId))
      .orderBy(desc(fuelLogs.recordedAt), desc(fuelLogs.id))
      .limit(limit);
    return { items };
  }

  async remove(deviceId: number): Promise<void> {
    await this.findAccessible(deviceId, 'manage');
    const res = await this.db.delete(devices).where(eq(devices.id, deviceId)).returning({ id: devices.id });
    if (res.length === 0) throw new NotFoundException('Device not found');
  }

  async listShares(deviceId: number) {
    await this.findAccessible(deviceId, 'manage');
    return this.db.select().from(deviceShares).where(eq(deviceShares.deviceId, deviceId));
  }

  async createShare(deviceId: number, input: CreateShareInput) {
    const { device } = await this.findAccessible(deviceId, 'manage');
    if (!input.email && !input.publicLink) {
      throw new BadRequestException('Provide either email or publicLink=true');
    }

    let sharedWithUserId: number | null = null;
    if (input.email) {
      const [targetUser] = await this.db.select().from(users).where(eq(users.email, input.email.toLowerCase()));
      if (!targetUser) throw new NotFoundException('Target user not found');
      sharedWithUserId = targetUser.id;
    }

    const shareToken = input.publicLink ? randomBytes(20).toString('hex') : null;
    const expiresAt = input.publicLink ? new Date(Date.now() + input.expiresInHours * 3600 * 1000) : null;

    const [created] = await this.db
      .insert(deviceShares)
      .values({
        deviceId: device.id,
        sharedWithUserId,
        role: input.publicLink ? 'viewer' : input.role,
        shareToken,
        expiresAt,
      })
      .returning();

    if (input.email && shareToken) {
      await this.mail.sendShareInviteEmail(input.email, device.name, `${this.appUrl}/api/share/${shareToken}`);
    }
    return created;
  }

  async removeShare(deviceId: number, shareId: number): Promise<void> {
    await this.findAccessible(deviceId, 'manage');
    const deleted = await this.db
      .delete(deviceShares)
      .where(and(eq(deviceShares.id, shareId), eq(deviceShares.deviceId, deviceId)))
      .returning({ id: deviceShares.id });
    if (deleted.length === 0) throw new NotFoundException('Share not found');
  }

  async getPublicShare(token: string) {
    const [share] = await this.db.select().from(deviceShares).where(eq(deviceShares.shareToken, token));
    if (!share || (share.expiresAt && share.expiresAt < new Date())) {
      throw new NotFoundException('Share link expired or invalid');
    }
    const [device] = await this.db.select().from(devices).where(eq(devices.id, share.deviceId));
    if (!device) throw new NotFoundException('Device not found');
    return {
      name: device.name,
      plateNumber: device.plateNumber,
      vehicleType: device.vehicleType,
      status: device.status,
      motionState: device.motionState,
      lastLat: device.lastLat,
      lastLon: device.lastLon,
      lastSpeedKmh: device.lastSpeedKmh,
      lastCourse: device.lastCourse,
      lastSeenAt: device.lastSeenAt,
      expiresAt: share.expiresAt,
    };
  }
}
