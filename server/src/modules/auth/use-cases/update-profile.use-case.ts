import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { UpdateProfileInput } from '../auth.schemas.js';
import { toUserResponse } from '../auth.types.js';
import { UsersRepository } from '../users.repository.js';

@Injectable()
export class UpdateProfileUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(userId: number, input: UpdateProfileInput) {
    const updated = await this.users.updateProfile(userId, input);
    if (!updated) throw new UnauthorizedException();
    return toUserResponse(updated);
  }
}
