import { Body, Controller, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '../../db/schema.js';
import {
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type GoogleTokenInput,
  googleTokenSchema,
  type LoginInput,
  loginSchema,
  type RefreshInput,
  refreshSchema,
  type RegisterInput,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
  type VerifyEmailInput,
  verifyEmailSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { toUserResponse } from './auth.types.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register with email and password (sends SMTP verification)' })
  register(@Body({ schema: registerSchema }) body: RegisterInput) {
    return this.auth.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in with email and password' })
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.auth.login(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  refresh(@Body({ schema: refreshSchema }) body: RefreshInput) {
    return this.auth.refresh(body.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke refresh token' })
  async logout(@Body({ schema: refreshSchema }) body: RefreshInput) {
    await this.auth.logout(body.refreshToken);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify email using token sent via SMTP' })
  verifyEmail(@Body({ schema: verifyEmailSchema }) body: VerifyEmailInput) {
    return this.auth.verifyEmail(body.token);
  }

  @Public()
  @Get('verify-email')
  @ApiOperation({ summary: 'Verify email via GET link from email' })
  verifyEmailGet(@Query('token') token: string) {
    return this.auth.verifyEmail(token ?? '');
  }

  @ApiBearerAuth()
  @Can.Anyone()
  @Post('resend-verification')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resend SMTP verification email' })
  resendVerification(@CurrentUser() user: User) {
    return this.auth.resendVerification(user);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send password reset email via SMTP' })
  forgotPassword(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordInput) {
    return this.auth.forgotPassword(body);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reset password with token' })
  resetPassword(@Body({ schema: resetPasswordSchema }) body: ResetPasswordInput) {
    return this.auth.resetPassword(body);
  }

  @Public()
  @Get('google')
  @ApiOperation({ summary: 'Get Google OAuth2 authorization URL' })
  googleAuthUrl() {
    return { url: this.auth.getGoogleAuthUrl() };
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ summary: 'Google OAuth2 callback' })
  googleCallback(@Query('code') code: string) {
    return this.auth.handleGoogleCallback(code);
  }

  @Public()
  @Post('google/token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in with Google ID token (Mobile / SPA)' })
  googleToken(@Body({ schema: googleTokenSchema }) body: GoogleTokenInput) {
    return this.auth.loginWithGoogleIdToken(body.idToken);
  }

  @ApiBearerAuth()
  @Can.Anyone()
  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated user' })
  me(@CurrentUser() user: User) {
    return toUserResponse(user);
  }

  @ApiBearerAuth()
  @Can.Anyone()
  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile & alert preferences' })
  updateMe(@CurrentUser() user: User, @Body({ schema: updateProfileSchema }) body: UpdateProfileInput) {
    return this.auth.updateProfile(user.id, body);
  }
}
