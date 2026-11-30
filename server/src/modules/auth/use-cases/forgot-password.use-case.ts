import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MailService } from '../../../mail/mail.service.js';
import type { ForgotPasswordInput } from '../auth.schemas.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class ForgotPasswordUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly mail: MailService,
  ) {}

  async execute(input: ForgotPasswordInput) {
    const user = await this.users.findByEmail(input.email);
    if (user) {
      const token = randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await this.users.setResetToken(user.id, token, expiresAt);
      await this.mail.sendPasswordResetEmail(user.email, user.name, token);
    }
    return { message: 'If that email exists, a reset link has been sent.' };
  }
}
