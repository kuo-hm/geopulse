import { Injectable } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';

@Injectable()
export class RefreshTokenUseCase {
  constructor(private readonly tokens: TokenService) {}

  execute(refreshToken: string) {
    return this.tokens.refresh(refreshToken);
  }
}
