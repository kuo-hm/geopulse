import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { EnvConfig } from '../../../config/env.schema.js';
import type { Database } from '../../../db/database.js';
import { deviceShares, users } from '../../../db/schema.js';
import { MailService } from '../../../mail/mail.service.js';
import { DeviceAccessService } from '../device-access.service.js';
import type { CreateShareInput } from '../devices.schemas.js';

@Injectable()
export class CreateDeviceShareUseCase {
  private readonly appUrl: string;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly deviceAccess: DeviceAccessService,
    private readonly mail: MailService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  async execute(deviceId: number, input: CreateShareInput) {
    const { device } = await this.deviceAccess.findAccessible(deviceId, 'manage');
    if (!input.email && !input.publicLink) {
      throw new BadRequestException('Provide either email or publicLink=true');
    }

    let sharedWithUserId: number | null = null;
    if (input.email) {
      const [targetUser] = await this.db
        .select()
        .from(users)
        .where(eq(users.email, input.email.toLowerCase()));
      if (!targetUser) throw new NotFoundException('Target user not found');
      sharedWithUserId = targetUser.id;
    }

    const shareToken = input.publicLink ? randomBytes(20).toString('hex') : null;
    const expiresAt = input.publicLink
      ? new Date(Date.now() + input.expiresInHours * 3600 * 1000)
      : null;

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
      await this.mail.sendShareInviteEmail(
        input.email,
        device.name,
        `${this.appUrl}/api/share/${shareToken}`,
      );
    }
    return created;
  }
}
