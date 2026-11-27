import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController],
  providers: [UsersRepository, JwtAuthProvider, AuthService],
  exports: [UsersRepository],
})
export class AuthModule {}
