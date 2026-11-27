import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { EnvConfig } from '../../config/env.schema.js';
import type { User } from '../../db/schema.js';
import { MailService } from '../../mail/mail.service.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from './auth.schemas.js';
import { toUserResponse } from './auth.types.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class AuthService {
  private readonly googleClient: OAuth2Client;
  private readonly googleClientId: string;

  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.googleClientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
    const googleSecret = config.get('GOOGLE_CLIENT_SECRET', { infer: true });
    const callbackUrl = config.get('GOOGLE_CALLBACK_URL', { infer: true });
    this.googleClient = new OAuth2Client(this.googleClientId || undefined, googleSecret || undefined, callbackUrl);
  }

  async register(input: RegisterInput) {
    const passwordHash = await this.passwordHasher.hash(input.password);
    const verifyToken = randomBytes(24).toString('hex');
    const user = await this.users.createWithPassword({
      email: input.email,
      passwordHash,
      name: input.name,
      emailVerifyToken: verifyToken,
    });
    await this.mail.sendVerificationEmail(user.email, user.name, verifyToken);
    const issued = await this.tokens.issue(String(user.id), { method: 'password' });
    return { ...issued, user: toUserResponse(user) };
  }

  async login(input: LoginInput) {
    const found = await this.users.findCredentials(input.email);
    const valid = await this.passwordHasher.verify(input.password, found?.passwordHash ?? undefined);
    if (!valid || !found) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (found.passwordHash && this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.passwordHasher.hash(input.password));
    }
    const issued = await this.tokens.issue(String(found.user.id), { method: 'password' });
    return { ...issued, user: toUserResponse(found.user) };
  }

  async refresh(refreshToken: string) {
    return this.tokens.refresh(refreshToken);
  }

  async logout(refreshToken: string) {
    await this.tokens.revoke(refreshToken);
  }

  async verifyEmail(token: string) {
    const user = await this.users.markEmailVerified(token);
    if (!user) throw new BadRequestException('Invalid or expired verification token');
    return { verified: true, user: toUserResponse(user) };
  }

  async resendVerification(user: User) {
    if (user.emailVerified) return { sent: false, message: 'Email already verified' };
    const token = randomBytes(24).toString('hex');
    await this.users.setVerifyToken(user.id, token);
    await this.mail.sendVerificationEmail(user.email, user.name, token);
    return { sent: true };
  }

  async forgotPassword(input: ForgotPasswordInput) {
    const user = await this.users.findByEmail(input.email);
    if (user) {
      const token = randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await this.users.setResetToken(user.id, token, expiresAt);
      await this.mail.sendPasswordResetEmail(user.email, user.name, token);
    }
    return { message: 'If that email exists, a reset link has been sent.' };
  }

  async resetPassword(input: ResetPasswordInput) {
    const user = await this.users.findByResetToken(input.token);
    if (!user || !user.resetPasswordExpiresAt || user.resetPasswordExpiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }
    const hash = await this.passwordHasher.hash(input.newPassword);
    await this.users.updatePasswordHash(user.id, hash);
    return { reset: true };
  }

  getGoogleAuthUrl(): string {
    if (!this.googleClientId) {
      throw new BadRequestException('GOOGLE_CLIENT_ID is not configured');
    }
    return this.googleClient.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
    });
  }

  async handleGoogleCallback(code: string) {
    if (!this.googleClientId) {
      throw new BadRequestException('GOOGLE_CLIENT_ID is not configured');
    }
    const { tokens } = await this.googleClient.getToken(code);
    if (!tokens.id_token) throw new UnauthorizedException('Google did not return an ID token');
    return this.loginWithGoogleIdToken(tokens.id_token);
  }

  async loginWithGoogleIdToken(idToken: string) {
    if (!this.googleClientId) {
      throw new BadRequestException('GOOGLE_CLIENT_ID is not configured');
    }
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: this.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.sub) {
      throw new UnauthorizedException('Invalid Google ID token');
    }
    const user = await this.users.upsertGoogleUser({
      googleId: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email.split('@')[0],
      avatarUrl: payload.picture,
    });
    const issued = await this.tokens.issue(String(user.id), { method: 'google' });
    return { ...issued, user: toUserResponse(user) };
  }

  async updateProfile(userId: number, input: UpdateProfileInput) {
    const updated = await this.users.updateProfile(userId, input);
    if (!updated) throw new UnauthorizedException();
    return toUserResponse(updated);
  }
}
