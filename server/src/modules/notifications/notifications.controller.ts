import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '../../db/schema.js';
import {
  type RegisterPushTokenInput,
  registerPushTokenSchema,
  type RemovePushTokenByValueInput,
  removePushTokenByValueSchema,
} from './notifications.schemas.js';
import { ListPushTokensUseCase } from './use-cases/list-push-tokens.use-case.js';
import { RegisterPushTokenUseCase } from './use-cases/register-push-token.use-case.js';
import { RemovePushTokenUseCase } from './use-cases/remove-push-token.use-case.js';
import { SendTestPushUseCase } from './use-cases/send-test-push.use-case.js';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications/push-tokens')
export class NotificationsController {
  constructor(
    private readonly registerPushToken: RegisterPushTokenUseCase,
    private readonly listPushTokens: ListPushTokensUseCase,
    private readonly removePushToken: RemovePushTokenUseCase,
    private readonly sendTestPush: SendTestPushUseCase,
  ) {}

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Register a mobile/web push notification token (FCM / Expo / APNs)' })
  register(
    @CurrentUser() user: User,
    @Body({ schema: registerPushTokenSchema }) body: RegisterPushTokenInput,
  ) {
    return this.registerPushToken.execute(user.id, body);
  }

  @Post('test')
  @Can.Anyone()
  @ApiOperation({ summary: 'Send a test push notification via Knock to the current user' })
  testPush(@CurrentUser() user: User) {
    return this.sendTestPush.execute(user);
  }

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List registered push tokens for current user' })
  list(@CurrentUser() user: User) {
    return this.listPushTokens.execute(user.id);
  }

  @Delete('by-token')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a push token by token value (e.g. on mobile logout)' })
  removeByToken(
    @CurrentUser() user: User,
    @Body({ schema: removePushTokenByValueSchema }) body: RemovePushTokenByValueInput,
  ) {
    return this.removePushToken.executeByToken(user.id, body.token);
  }

  @Delete(':id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a push token' })
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.removePushToken.execute(user.id, id);
  }
}
