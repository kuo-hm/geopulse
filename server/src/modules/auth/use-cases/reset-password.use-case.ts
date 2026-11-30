import { BadRequestException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { ResetPasswordInput } from '../auth.schemas.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class ResetPasswordUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(input: ResetPasswordInput) {
    const user = await this.users.findByResetToken(input.token);
    if (!user || !user.resetPasswordExpiresAt || user.resetPasswordExpiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }
    const hash = await this.passwordHasher.hash(input.newPassword);
    await this.users.updatePasswordHash(user.id, hash);
    return { reset: true };
  }
}
