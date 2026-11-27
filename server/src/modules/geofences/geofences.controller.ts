import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CreateGeofenceInput,
  createGeofenceSchema,
  type UpdateGeofenceInput,
  updateGeofenceSchema,
} from './geofences.schemas.js';
import { GeofencesService } from './geofences.service.js';

@ApiTags('geofences')
@ApiBearerAuth()
@Controller()
export class GeofencesController {
  constructor(private readonly geofences: GeofencesService) {}

  @Get('geofences')
  @Can.Anyone()
  @ApiOperation({ summary: 'List user geofences' })
  list() {
    return this.geofences.list();
  }

  @Post('geofences')
  @Can.Anyone()
  @ApiOperation({ summary: 'Create a circle or polygon geofence' })
  create(@Body({ schema: createGeofenceSchema }) body: CreateGeofenceInput) {
    return this.geofences.create(body);
  }

  @Patch('geofences/:id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update a geofence' })
  update(@Param('id', ParseIntPipe) id: number, @Body({ schema: updateGeofenceSchema }) body: UpdateGeofenceInput) {
    return this.geofences.update(id, body);
  }

  @Delete('geofences/:id')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a geofence' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.geofences.remove(id);
  }

  @Post('devices/:id/geofences/:geofenceId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Bind a geofence to a device' })
  bind(@Param('id', ParseIntPipe) id: number, @Param('geofenceId', ParseIntPipe) geofenceId: number) {
    return this.geofences.bindToDevice(id, geofenceId);
  }

  @Delete('devices/:id/geofences/:geofenceId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Unbind a geofence from a device' })
  unbind(@Param('id', ParseIntPipe) id: number, @Param('geofenceId', ParseIntPipe) geofenceId: number) {
    return this.geofences.unbindFromDevice(id, geofenceId);
  }
}
