import { BadRequestException, Injectable } from '@nestjs/common';
import { toUserResponse } from '../auth.types.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class VerifyEmailUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(token: string) {
    const user = await this.users.markEmailVerified(token);
    if (!user) throw new BadRequestException('Invalid or expired verification token');
    return { verified: true, user: toUserResponse(user) };
  }
}
