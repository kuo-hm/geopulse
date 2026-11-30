import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type CreateShareInput, createShareSchema } from './devices.schemas.js';
import { CreateDeviceShareUseCase } from './use-cases/create-device-share.use-case.js';
import { DeleteDeviceShareUseCase } from './use-cases/delete-device-share.use-case.js';
import { ListDeviceSharesUseCase } from './use-cases/list-device-shares.use-case.js';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices/:id/shares')
export class DeviceSharesController {
  constructor(
    private readonly listSharesUseCase: ListDeviceSharesUseCase,
    private readonly createShareUseCase: CreateDeviceShareUseCase,
    private readonly deleteShareUseCase: DeleteDeviceShareUseCase,
  ) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List device shares and public tracking links' })
  listShares(@Param('id', ParseIntPipe) id: number) {
    return this.listSharesUseCase.execute(id);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Share device with another user or generate an expiring public link' })
  createShare(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createShareSchema }) body: CreateShareInput,
  ) {
    return this.createShareUseCase.execute(id, body);
  }

  @Delete(':shareId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a device share' })
  removeShare(
    @Param('id', ParseIntPipe) id: number,
    @Param('shareId', ParseIntPipe) shareId: number,
  ) {
    return this.deleteShareUseCase.execute(id, shareId);
  }
}
