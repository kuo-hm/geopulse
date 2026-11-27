import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { RedisModule } from '../../redis/redis.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';
import { RedisRefreshTokenStore } from './redis-refresh-token.store.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [MailModule, RedisModule],
  controllers: [AuthController],
  providers: [UsersRepository, JwtAuthProvider, RedisRefreshTokenStore, AuthService],
  exports: [UsersRepository],
})
export class AuthModule {}
