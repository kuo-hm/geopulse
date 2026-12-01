import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module.js';
import { DevicesModule } from '../devices/devices.module.js';
import { MaintenanceController } from './maintenance.controller.js';
import { CreateMaintenanceItemUseCase } from './use-cases/create-maintenance-item.use-case.js';
import { DeleteMaintenanceItemUseCase } from './use-cases/delete-maintenance-item.use-case.js';
import { EvaluateMaintenanceAlertsUseCase } from './use-cases/evaluate-maintenance-alerts.use-case.js';
import { GetMaintenanceSpecsUseCase } from './use-cases/get-maintenance-specs.use-case.js';
import { ListMaintenanceItemsUseCase } from './use-cases/list-maintenance-items.use-case.js';
import { ListMaintenanceLogsUseCase } from './use-cases/list-maintenance-logs.use-case.js';
import { LogMaintenanceServiceUseCase } from './use-cases/log-maintenance-service.use-case.js';
import { SeedMaintenancePresetUseCase } from './use-cases/seed-maintenance-preset.use-case.js';
import { UpdateMaintenanceItemUseCase } from './use-cases/update-maintenance-item.use-case.js';

@Module({
  imports: [DevicesModule, AlertsModule],
  controllers: [MaintenanceController],
  providers: [
    ListMaintenanceItemsUseCase,
    GetMaintenanceSpecsUseCase,
    SeedMaintenancePresetUseCase,
    CreateMaintenanceItemUseCase,
    UpdateMaintenanceItemUseCase,
    DeleteMaintenanceItemUseCase,
    LogMaintenanceServiceUseCase,
    ListMaintenanceLogsUseCase,
    EvaluateMaintenanceAlertsUseCase,
  ],
  exports: [EvaluateMaintenanceAlertsUseCase],
})
export class MaintenanceModule {}
