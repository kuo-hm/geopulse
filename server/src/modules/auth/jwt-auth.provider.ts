import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { User } from '../../db/schema.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  async validate({ sub }: JwtClaims): Promise<User | null> {
    if (!sub) return null;
    const id = Number(sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return (await this.users.findById(id)) ?? null;
  }
}
