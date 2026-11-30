import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '../../db/schema.js';
import { type UpdateProfileInput, updateProfileSchema } from './auth.schemas.js';
import { toUserResponse } from './auth.types.js';
import { UpdateProfileUseCase } from './use-cases/update-profile.use-case.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth/me')
export class AuthProfileController {
  constructor(private readonly updateProfileUseCase: UpdateProfileUseCase) {}

  @Can.Anyone()
  @Get()
  @ApiOperation({ summary: 'Get current authenticated user' })
  me(@CurrentUser() user: User) {
    return toUserResponse(user);
  }

  @Can.Anyone()
  @Patch()
  @ApiOperation({ summary: 'Update current user profile & alert preferences' })
  updateMe(
    @CurrentUser() user: User,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileInput,
  ) {
    return this.updateProfileUseCase.execute(user.id, body);
  }
}
