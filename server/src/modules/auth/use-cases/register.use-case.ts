import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { MailService } from '../../../mail/mail.service.js';
import type { RegisterInput } from '../auth.schemas.js';
import { toUserResponse } from '../auth.types.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class RegisterUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
  ) {}

  async execute(input: RegisterInput) {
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
}
