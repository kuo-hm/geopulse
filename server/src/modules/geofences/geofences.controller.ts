import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CreateGeofenceInput,
  createGeofenceSchema,
  type UpdateGeofenceInput,
  updateGeofenceSchema,
} from './geofences.schemas.js';
import { BindGeofenceUseCase } from './use-cases/bind-geofence.use-case.js';
import { CreateGeofenceUseCase } from './use-cases/create-geofence.use-case.js';
import { DeleteGeofenceUseCase } from './use-cases/delete-geofence.use-case.js';
import { ListGeofencesUseCase } from './use-cases/list-geofences.use-case.js';
import { UnbindGeofenceUseCase } from './use-cases/unbind-geofence.use-case.js';
import { UpdateGeofenceUseCase } from './use-cases/update-geofence.use-case.js';

@ApiTags('geofences')
@ApiBearerAuth()
@Controller()
export class GeofencesController {
  constructor(
    private readonly listGeofences: ListGeofencesUseCase,
    private readonly createGeofence: CreateGeofenceUseCase,
    private readonly updateGeofence: UpdateGeofenceUseCase,
    private readonly deleteGeofence: DeleteGeofenceUseCase,
    private readonly bindGeofence: BindGeofenceUseCase,
    private readonly unbindGeofence: UnbindGeofenceUseCase,
  ) {}

  @Get('geofences')
  @Can.Anyone()
  @ApiOperation({ summary: 'List user geofences' })
  list() {
    return this.listGeofences.execute();
  }

  @Post('geofences')
  @Can.Anyone()
  @ApiOperation({ summary: 'Create a circle or polygon geofence' })
  create(@Body({ schema: createGeofenceSchema }) body: CreateGeofenceInput) {
    return this.createGeofence.execute(body);
  }

  @Patch('geofences/:id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update a geofence' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateGeofenceSchema }) body: UpdateGeofenceInput,
  ) {
    return this.updateGeofence.execute(id, body);
  }

  @Delete('geofences/:id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a geofence' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.deleteGeofence.execute(id);
  }

  @Post('devices/:id/geofences/:geofenceId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Bind a geofence to a device' })
  bind(
    @Param('id', ParseIntPipe) id: number,
    @Param('geofenceId', ParseIntPipe) geofenceId: number,
  ) {
    return this.bindGeofence.execute(id, geofenceId);
  }

  @Delete('devices/:id/geofences/:geofenceId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Unbind a geofence from a device' })
  unbind(
    @Param('id', ParseIntPipe) id: number,
    @Param('geofenceId', ParseIntPipe) geofenceId: number,
  ) {
    return this.unbindGeofence.execute(id, geofenceId);
  }
}
