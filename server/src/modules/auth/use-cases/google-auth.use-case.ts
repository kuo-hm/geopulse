import { Injectable } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { toUserResponse } from '../auth.types.js';
import { GoogleOAuthClient } from '../google-oauth.client.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class GoogleAuthUseCase {
  constructor(
    private readonly googleClient: GoogleOAuthClient,
    private readonly users: UsersRepository,
    private readonly tokens: TokenService,
  ) {}

  getAuthUrl(): string {
    return this.googleClient.generateAuthUrl();
  }

  async handleCallback(code: string) {
    const idToken = await this.googleClient.exchangeCodeForIdToken(code);
    return this.loginWithIdToken(idToken);
  }

  async loginWithIdToken(idToken: string) {
    const identity = await this.googleClient.verifyIdToken(idToken);
    const user = await this.users.upsertGoogleUser(identity);
    const issued = await this.tokens.issue(String(user.id), { method: 'google' });
    return { ...issued, user: toUserResponse(user) };
  }
}
