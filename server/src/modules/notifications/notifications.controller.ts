import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { User } from '../../db/schema.js';
import { NotificationsService } from './notifications.service.js';

const registerPushTokenSchema = z.object({
  platform: z.enum(['ios', 'android', 'web']),
  provider: z.enum(['fcm', 'expo', 'apns']).default('expo'),
  token: z.string().min(10).max(512),
});

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications/push-tokens')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Register a mobile/web push notification token (FCM / Expo / APNs)' })
  register(
    @CurrentUser() user: User,
    @Body({ schema: registerPushTokenSchema }) body: z.infer<typeof registerPushTokenSchema>,
  ) {
    return this.notifications.registerPushToken(user.id, body);
  }

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List registered push tokens for current user' })
  list(@CurrentUser() user: User) {
    return this.notifications.listPushTokens(user.id);
  }

  @Delete(':id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a push token' })
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.notifications.removePushToken(user.id, id);
  }
}
