import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DevicePolicy } from './device.policy.js';
import {
  type CreateDeviceInput,
  createDeviceSchema,
  type UpdateDeviceInput,
  updateDeviceSchema,
} from './devices.schemas.js';
import { CreateDeviceUseCase } from './use-cases/create-device.use-case.js';
import { DeleteDeviceUseCase } from './use-cases/delete-device.use-case.js';
import { GetDeviceUseCase } from './use-cases/get-device.use-case.js';
import { ListDevicesUseCase } from './use-cases/list-devices.use-case.js';
import { UpdateDeviceUseCase } from './use-cases/update-device.use-case.js';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(
    private readonly listDevices: ListDevicesUseCase,
    private readonly createDevice: CreateDeviceUseCase,
    private readonly getDevice: GetDeviceUseCase,
    private readonly updateDevice: UpdateDeviceUseCase,
    private readonly deleteDevice: DeleteDeviceUseCase,
  ) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List owned and shared GPS devices' })
  list() {
    return this.listDevices.execute();
  }

  @Post()
  @Can(DevicePolicy, 'create')
  @ApiOperation({ summary: 'Bind a new Baanool GPS-311 tracker by IMEI' })
  create(@Body({ schema: createDeviceSchema }) body: CreateDeviceInput) {
    return this.createDevice.execute(body);
  }

  @Get(':id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Get device details and latest state' })
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.getDevice.execute(id);
  }

  @Patch(':id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update device settings, sleep mode, overspeed, and fuel parameters' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateDeviceSchema }) body: UpdateDeviceInput,
  ) {
    return this.updateDevice.execute(id, body);
  }

  @Delete(':id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Unbind and delete a device' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.deleteDevice.execute(id);
  }
}
