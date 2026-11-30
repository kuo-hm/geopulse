import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { type GoogleTokenInput, googleTokenSchema } from './auth.schemas.js';
import { GoogleAuthUseCase } from './use-cases/google-auth.use-case.js';

@ApiTags('auth')
@Controller('auth/google')
export class AuthGoogleController {
  constructor(private readonly googleAuth: GoogleAuthUseCase) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get Google OAuth2 authorization URL' })
  googleAuthUrl() {
    return { url: this.googleAuth.getAuthUrl() };
  }

  @Public()
  @Get('callback')
  @ApiOperation({ summary: 'Google OAuth2 callback' })
  googleCallback(@Query('code') code: string) {
    return this.googleAuth.handleCallback(code);
  }

  @Public()
  @Post('token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in with Google ID token (Mobile / SPA)' })
  googleToken(@Body({ schema: googleTokenSchema }) body: GoogleTokenInput) {
    return this.googleAuth.loginWithIdToken(body.idToken);
  }
}
