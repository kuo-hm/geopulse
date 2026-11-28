import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { DevicePolicy } from './device.policy.js';
import {
  type CreateDeviceInput,
  createDeviceSchema,
  type CreateShareInput,
  createShareSchema,
  type LogFuelInput,
  logFuelSchema,
  type UpdateDeviceInput,
  updateDeviceSchema,
} from './devices.schemas.js';
import { DevicesService } from './devices.service.js';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List owned and shared GPS devices' })
  list() {
    return this.devices.list();
  }

  @Post()
  @Can(DevicePolicy, 'create')
  @ApiOperation({ summary: 'Bind a new Baanool GPS-311 tracker by IMEI' })
  create(@Body({ schema: createDeviceSchema }) body: CreateDeviceInput) {
    return this.devices.create(body);
  }

  @Get(':id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Get device details and latest state' })
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.devices.getOne(id);
  }

  @Patch(':id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update device settings, sleep mode, overspeed, and fuel parameters' })
  update(@Param('id', ParseIntPipe) id: number, @Body({ schema: updateDeviceSchema }) body: UpdateDeviceInput) {
    return this.devices.update(id, body);
  }

  @Delete(':id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Unbind and delete a device' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.devices.remove(id);
  }

  @Get(':id/shares')
  @Can.Anyone()
  @ApiOperation({ summary: 'List device shares and public tracking links' })
  listShares(@Param('id', ParseIntPipe) id: number) {
    return this.devices.listShares(id);
  }

  @Post(':id/shares')
  @Can.Anyone()
  @ApiOperation({ summary: 'Share device with another user or generate an expiring public link' })
  createShare(@Param('id', ParseIntPipe) id: number, @Body({ schema: createShareSchema }) body: CreateShareInput) {
    return this.devices.createShare(id, body);
  }

  @Delete(':id/shares/:shareId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a device share' })
  removeShare(@Param('id', ParseIntPipe) id: number, @Param('shareId', ParseIntPipe) shareId: number) {
    return this.devices.removeShare(id, shareId);
  }

  @Post(':id/fuel')
  @Can.Anyone()
  @ApiOperation({ summary: 'Log a fuel refill, full tank, or manual tank level calibration' })
  logFuel(@Param('id', ParseIntPipe) id: number, @Body({ schema: logFuelSchema }) body: LogFuelInput) {
    return this.devices.logFuel(id, body);
  }

  @Get(':id/fuel/logs')
  @Can.Anyone()
  @ApiOperation({ summary: 'List recent fuel refill & calibration logs' })
  listFuelLogs(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit', { schema: z.coerce.number().int().min(1).max(100).default(30) }) limit: number,
  ) {
    return this.devices.listFuelLogs(id, limit);
  }
}

@ApiTags('share')
@Controller('share')
export class ShareController {
  constructor(private readonly devices: DevicesService) {}

  @Public()
  @Get(':token')
  @ApiOperation({ summary: 'Public read-only live location view via share token' })
  getPublicShare(@Param('token') token: string) {
    return this.devices.getPublicShare(token);
  }
}
