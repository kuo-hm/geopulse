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
import { CreateMaintenanceItemUseCase } from './use-cases/create-maintenance-item.use-case.js';
import { DeleteMaintenanceItemUseCase } from './use-cases/delete-maintenance-item.use-case.js';
import { GetMaintenanceSpecsUseCase } from './use-cases/get-maintenance-specs.use-case.js';
import { ListMaintenanceItemsUseCase } from './use-cases/list-maintenance-items.use-case.js';
import { ListMaintenanceLogsUseCase } from './use-cases/list-maintenance-logs.use-case.js';
import { LogMaintenanceServiceUseCase } from './use-cases/log-maintenance-service.use-case.js';
import { SeedMaintenancePresetUseCase } from './use-cases/seed-maintenance-preset.use-case.js';
import { UpdateMaintenanceItemUseCase } from './use-cases/update-maintenance-item.use-case.js';

@ApiTags('maintenance')
@ApiBearerAuth()
@Controller('devices/:id/maintenance')
export class MaintenanceController {
  constructor(
    private readonly listItems: ListMaintenanceItemsUseCase,
    private readonly getSpecsUseCase: GetMaintenanceSpecsUseCase,
    private readonly seedPresetUseCase: SeedMaintenancePresetUseCase,
    private readonly createItem: CreateMaintenanceItemUseCase,
    private readonly listLogsUseCase: ListMaintenanceLogsUseCase,
    private readonly updateItem: UpdateMaintenanceItemUseCase,
    private readonly deleteItem: DeleteMaintenanceItemUseCase,
    private readonly logServiceUseCase: LogMaintenanceServiceUseCase,
  ) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List maintenance items with live odometer/date due status' })
  list(@Param('id', ParseIntPipe) id: number) {
    return this.listItems.execute(id);
  }

  @Post('preset')
  @Can.Anyone()
  @ApiOperation({ summary: 'Apply Voge CU525 (belt or chain) factory maintenance schedule' })
  seedPreset(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: seedMaintenancePresetSchema }) body: SeedMaintenancePresetInput,
  ) {
    return this.seedPresetUseCase.execute(id, body);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({ summary: 'Add a custom maintenance item' })
  create(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createMaintenanceItemSchema }) body: CreateMaintenanceItemInput,
  ) {
    return this.createItem.execute(id, body);
  }

  @Get('logs')
  @Can.Anyone()
  @ApiOperation({ summary: 'List maintenance service history logs' })
  listLogs(@Param('id', ParseIntPipe) id: number, @Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 30;
    return this.listLogsUseCase.execute(id, Number.isFinite(parsed) ? parsed : 30);
  }

  @Get('specs')
  @Can.Anyone()
  @ApiOperation({ summary: 'Get reference maintenance specs for the device profile' })
  getSpecs(@Param('id', ParseIntPipe) id: number) {
    return this.getSpecsUseCase.execute(id);
  }

  @Patch(':itemId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Update a maintenance item or set its last service km/date' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body({ schema: updateMaintenanceItemSchema }) body: UpdateMaintenanceItemInput,
  ) {
    return this.updateItem.execute(id, itemId, body);
  }

  @Delete(':itemId')
  @Can.Anyone()
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a maintenance item' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.deleteItem.execute(id, itemId);
  }

  @Post(':itemId/log')
  @Can.Anyone()
  @ApiOperation({ summary: 'Log a completed maintenance service and reset interval' })
  logService(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body({ schema: logMaintenanceServiceSchema }) body: LogMaintenanceServiceInput,
  ) {
    return this.logServiceUseCase.execute(id, itemId, body);
  }
}
