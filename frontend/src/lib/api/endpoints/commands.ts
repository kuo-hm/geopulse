import { http } from "../client";
import type {
  ApiCommand,
  ApiDevice,
  CobanCommandType,
  TrackerPresetKey,
} from "../types";

export const commandsApi = {
  send: (
    deviceId: number,
    commandType: CobanCommandType,
    params?: Record<string, unknown>,
  ) =>
    http.post<{ id: number; status: string }>(`/devices/${deviceId}/commands`, {
      commandType,
      ...(params ? { params } : {}),
    }),

  applyPreset: (deviceId: number, preset: TrackerPresetKey) =>
    http.post<{
      preset: TrackerPresetKey;
      device: ApiDevice;
      commands: ApiCommand[];
    }>(`/devices/${deviceId}/commands/preset`, { preset }),

  list: (deviceId: number, limit = 50) =>
    http.get<{ items: ApiCommand[]; nextCursor: number | null }>(
      `/devices/${deviceId}/commands?limit=${limit}`,
    ),

  retry: (deviceId: number, commandId: number) =>
    http.post<ApiCommand>(`/devices/${deviceId}/commands/${commandId}/retry`),

  cancel: (deviceId: number, commandId: number) =>
    http.delete<ApiCommand>(`/devices/${deviceId}/commands/${commandId}`),
};
