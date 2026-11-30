import { Injectable } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';

@Injectable()
export class LogoutUseCase {
  constructor(private readonly tokens: TokenService) {}

  async execute(refreshToken: string): Promise<void> {
    await this.tokens.revoke(refreshToken);
  }
}
