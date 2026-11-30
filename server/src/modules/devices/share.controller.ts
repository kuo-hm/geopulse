import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetPublicShareUseCase } from './use-cases/get-public-share.use-case.js';

@ApiTags('share')
@Controller('share')
export class ShareController {
  constructor(private readonly getPublicShareUseCase: GetPublicShareUseCase) {}

  @Public()
  @Get(':token')
  @ApiOperation({ summary: 'Public read-only live location view via share token' })
  getPublicShare(@Param('token') token: string) {
    return this.getPublicShareUseCase.execute(token);
  }
}
