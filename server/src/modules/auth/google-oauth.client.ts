import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { EnvConfig } from '../../config/env.schema.js';

export interface VerifiedGoogleIdentity {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

@Injectable()
export class GoogleOAuthClient {
  private readonly googleClient: OAuth2Client;
  private readonly googleClientId: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.googleClientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
    const googleSecret = config.get('GOOGLE_CLIENT_SECRET', { infer: true });
    const callbackUrl = config.get('GOOGLE_CALLBACK_URL', { infer: true });
    this.googleClient = new OAuth2Client(
      this.googleClientId || undefined,
      googleSecret || undefined,
      callbackUrl,
    );
  }

  private assertConfigured() {
    if (!this.googleClientId) {
      throw new BadRequestException('GOOGLE_CLIENT_ID is not configured');
    }
  }

  generateAuthUrl(): string {
    this.assertConfigured();
    return this.googleClient.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
    });
  }

  async exchangeCodeForIdToken(code: string): Promise<string> {
    this.assertConfigured();
    const { tokens } = await this.googleClient.getToken(code);
    if (!tokens.id_token) throw new UnauthorizedException('Google did not return an ID token');
    return tokens.id_token;
  }

  async verifyIdToken(idToken: string): Promise<VerifiedGoogleIdentity> {
    this.assertConfigured();
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: this.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.sub) {
      throw new UnauthorizedException('Invalid Google ID token');
    }
    return {
      googleId: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email.split('@')[0],
      avatarUrl: payload.picture,
    };
  }
}
