import { http } from "../client";
import type {
  ApiDevice,
  ApiFuelLog,
  ApiFuelLogsResponse,
  BindDeviceInput,
  LogFuelInput,
  UpdateDeviceInput,
} from "../types";

export const devicesApi = {
  list: () => http.get<ApiDevice[]>("/devices"),

  bind: (input: BindDeviceInput) =>
    http.post<ApiDevice>("/devices", {
      imei: input.imei,
      name: input.name,
      ...(input.plateNumber ? { plateNumber: input.plateNumber } : {}),
      vehicleType: input.vehicleType ?? "car",
      ...(input.fuelLPer100Km !== undefined
        ? { fuelLPer100Km: input.fuelLPer100Km }
        : {}),
    }),

  update: (id: number, payload: UpdateDeviceInput) =>
    http.patch<ApiDevice>(`/devices/${id}`, payload),

  remove: (id: number) => http.delete(`/devices/${id}`),

  logFuel: (deviceId: number, payload: LogFuelInput) =>
    http.post<{ device: ApiDevice; log: ApiFuelLog }>(
      `/devices/${deviceId}/fuel`,
      payload,
    ),

  listFuelLogs: (deviceId: number, limit = 50) =>
    http.get<ApiFuelLogsResponse>(
      `/devices/${deviceId}/fuel/logs?limit=${limit}`,
    ),

  deleteFuelLog: (deviceId: number, logId: number) =>
    http.delete<{ deleted: boolean; id: number }>(
      `/devices/${deviceId}/fuel/logs/${logId}`,
    ),
};
