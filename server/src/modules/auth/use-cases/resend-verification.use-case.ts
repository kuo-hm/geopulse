import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { User } from '../../../db/schema.js';
import { MailService } from '../../../mail/mail.service.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class ResendVerificationUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly mail: MailService,
  ) {}

  async execute(user: User) {
    if (user.emailVerified) return { sent: false, message: 'Email already verified' };
    const token = randomBytes(24).toString('hex');
    await this.users.setVerifyToken(user.id, token);
    await this.mail.sendVerificationEmail(user.email, user.name, token);
    return { sent: true };
  }
}
