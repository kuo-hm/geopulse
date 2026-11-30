import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module.js';
import { RedisModule } from '../../redis/redis.module.js';
import { AuthGoogleController } from './auth-google.controller.js';
import { AuthProfileController } from './auth-profile.controller.js';
import { AuthVerificationController } from './auth-verification.controller.js';
import { AuthController } from './auth.controller.js';
import { GoogleOAuthClient } from './google-oauth.client.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';
import { RedisRefreshTokenStore } from './redis-refresh-token.store.js';
import { ForgotPasswordUseCase } from './use-cases/forgot-password.use-case.js';
import { GoogleAuthUseCase } from './use-cases/google-auth.use-case.js';
import { LoginUseCase } from './use-cases/login.use-case.js';
import { LogoutUseCase } from './use-cases/logout.use-case.js';
import { RefreshTokenUseCase } from './use-cases/refresh-token.use-case.js';
import { RegisterUseCase } from './use-cases/register.use-case.js';
import { ResendVerificationUseCase } from './use-cases/resend-verification.use-case.js';
import { ResetPasswordUseCase } from './use-cases/reset-password.use-case.js';
import { UpdateProfileUseCase } from './use-cases/update-profile.use-case.js';
import { VerifyEmailUseCase } from './use-cases/verify-email.use-case.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [MailModule, RedisModule],
  controllers: [
    AuthController,
    AuthVerificationController,
    AuthGoogleController,
    AuthProfileController,
  ],
  providers: [
    UsersRepository,
    JwtAuthProvider,
    RedisRefreshTokenStore,
    GoogleOAuthClient,
    RegisterUseCase,
    LoginUseCase,
    RefreshTokenUseCase,
    LogoutUseCase,
    VerifyEmailUseCase,
    ResendVerificationUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    GoogleAuthUseCase,
    UpdateProfileUseCase,
  ],
  exports: [UsersRepository],
})
export class AuthModule {}
