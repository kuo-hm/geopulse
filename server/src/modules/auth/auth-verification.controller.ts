import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '../../db/schema.js';
import {
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type VerifyEmailInput,
  verifyEmailSchema,
} from './auth.schemas.js';
import { ForgotPasswordUseCase } from './use-cases/forgot-password.use-case.js';
import { ResendVerificationUseCase } from './use-cases/resend-verification.use-case.js';
import { ResetPasswordUseCase } from './use-cases/reset-password.use-case.js';
import { VerifyEmailUseCase } from './use-cases/verify-email.use-case.js';

@ApiTags('auth')
@Controller('auth')
export class AuthVerificationController {
  constructor(
    private readonly verifyEmailUseCase: VerifyEmailUseCase,
    private readonly resendVerificationUseCase: ResendVerificationUseCase,
    private readonly forgotPasswordUseCase: ForgotPasswordUseCase,
    private readonly resetPasswordUseCase: ResetPasswordUseCase,
  ) {}

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify email using token sent via SMTP' })
  verifyEmail(@Body({ schema: verifyEmailSchema }) body: VerifyEmailInput) {
    return this.verifyEmailUseCase.execute(body.token);
  }

  @Public()
  @Get('verify-email')
  @ApiOperation({ summary: 'Verify email via GET link from email' })
  verifyEmailGet(@Query('token') token: string) {
    return this.verifyEmailUseCase.execute(token ?? '');
  }

  @ApiBearerAuth()
  @Can.Anyone()
  @Post('resend-verification')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resend SMTP verification email' })
  resendVerification(@CurrentUser() user: User) {
    return this.resendVerificationUseCase.execute(user);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send password reset email via SMTP' })
  forgotPassword(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordInput) {
    return this.forgotPasswordUseCase.execute(body);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reset password with token' })
  resetPassword(@Body({ schema: resetPasswordSchema }) body: ResetPasswordInput) {
    return this.resetPasswordUseCase.execute(body);
  }
}
