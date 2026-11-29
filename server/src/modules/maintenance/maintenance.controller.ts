import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CreateMaintenanceItemInput,
  createMaintenanceItemSchema,
  type LogMaintenanceServiceInput,
  logMaintenanceServiceSchema,
  type SeedMaintenancePresetInput,
  seedMaintenancePresetSchema,
  type UpdateMaintenanceItemInput,
  updateMaintenanceItemSchema,
} from './maintenance.schemas.js';
import { MaintenanceService } from './maintenance.service.js';

@ApiTags('maintenance')
@ApiBearerAuth()
@Controller('devices/:id/maintenance')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List maintenance items with live odometer/date due status' })
  list(@Param('id', ParseIntPipe) id: number) {
    return this.maintenance.list(id);
  }

  @Post('preset')
  @Can.Anyone()
  @ApiOperation({ summary: 'Apply Voge CU525 (belt or chain) factory maintenance schedule' })
  seedPreset(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: seedMaintenancePresetSchema }) body: SeedMaintenancePresetInput,
  ) {
    return this.maintenance.seedPreset(id, body);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Add a custom maintenance item' })
  create(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createMaintenanceItemSchema }) body: CreateMaintenanceItemInput,
  ) {
    return this.maintenance.create(id, body);
  }

  @Get('logs')
  @Can.Anyone()
  @ApiOperation({ summary: 'List maintenance service history logs' })
  listLogs(@Param('id', ParseIntPipe) id: number, @Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 30;
    return this.maintenance.listLogs(id, Number.isFinite(parsed) ? parsed : 30);
  }

  @Patch(':itemId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update a maintenance item or set its last service km/date' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body({ schema: updateMaintenanceItemSchema }) body: UpdateMaintenanceItemInput,
  ) {
    return this.maintenance.update(id, itemId, body);
  }

  @Delete(':itemId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a maintenance item' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.maintenance.remove(id, itemId);
  }

  @Post(':itemId/log')
  @Can.Anyone()
  @ApiOperation({ summary: 'Log a completed maintenance service and reset interval' })
  logService(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body({ schema: logMaintenanceServiceSchema }) body: LogMaintenanceServiceInput,
  ) {
    return this.maintenance.logService(id, itemId, body);
  }
}
