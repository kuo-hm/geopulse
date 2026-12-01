import { http } from "../client";
import type {
  ApiMaintenanceItem,
  ApiMaintenanceLog,
  ApiMaintenanceSpecs,
  ApiMaintenanceSummary,
  CreateMaintenanceItemInput,
  LogMaintenanceServiceInput,
  MaintenancePresetProfile,
  UpdateMaintenanceItemInput,
} from "../types";

export const maintenanceApi = {
  getSummary: (deviceId: number) =>
    http.get<ApiMaintenanceSummary>(`/devices/${deviceId}/maintenance`),

  seedPreset: (
    deviceId: number,
    profile: MaintenancePresetProfile = "voge_cu525_belt",
  ) =>
    http.post<ApiMaintenanceSummary>(
      `/devices/${deviceId}/maintenance/preset`,
      { profile },
    ),

  createItem: (deviceId: number, payload: CreateMaintenanceItemInput) =>
    http.post<ApiMaintenanceItem>(`/devices/${deviceId}/maintenance`, payload),

  updateItem: (
    deviceId: number,
    itemId: number,
    payload: UpdateMaintenanceItemInput,
  ) =>
    http.patch<ApiMaintenanceItem>(
      `/devices/${deviceId}/maintenance/${itemId}`,
      payload,
    ),

  deleteItem: (deviceId: number, itemId: number) =>
    http.delete(`/devices/${deviceId}/maintenance/${itemId}`),

  logService: (
    deviceId: number,
    itemId: number,
    payload: LogMaintenanceServiceInput,
  ) =>
    http.post<{ log: ApiMaintenanceLog; item: ApiMaintenanceItem }>(
      `/devices/${deviceId}/maintenance/${itemId}/log`,
      payload,
    ),

  listLogs: (deviceId: number, limit = 30) =>
    http.get<ApiMaintenanceLog[]>(
      `/devices/${deviceId}/maintenance/logs?limit=${limit}`,
    ),

  getSpecs: (deviceId: number) =>
    http.get<ApiMaintenanceSpecs>(`/devices/${deviceId}/maintenance/specs`),
};
