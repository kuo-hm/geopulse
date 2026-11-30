import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { LoginInput } from '../auth.schemas.js';
import { toUserResponse } from '../auth.types.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute(input: LoginInput) {
    const found = await this.users.findCredentials(input.email);
    const valid = await this.passwordHasher.verify(input.password, found?.passwordHash ?? undefined);
    if (!valid || !found) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (found.passwordHash && this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(input.password),
      );
    }
    const issued = await this.tokens.issue(String(found.user.id), { method: 'password' });
    return { ...issued, user: toUserResponse(found.user) };
  }
}
