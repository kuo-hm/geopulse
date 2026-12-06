'use client';

import type { UseQueryOptions } from '@tanstack/react-query';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { alertsApi } from './endpoints/alerts';
import { commandsApi } from './endpoints/commands';
import { devicesApi } from './endpoints/devices';
import { geofencesApi } from './endpoints/geofences';
import { maintenanceApi } from './endpoints/maintenance';
import { reportsApi } from './endpoints/reports';
import { shareApi } from './endpoints/share';
import type {
  ApiAlert,
  ApiCommand,
  ApiDevice,
  ApiFuelLog,
  ApiFuelLogsResponse,
  ApiGeofence,
  ApiMaintenanceLog,
  ApiMaintenanceSummary,
  ApiPosition,
  ApiPublicShare,
  ApiSummaryReport,
  ApiTripsResponse,
  BindDeviceInput,
  CobanCommandType,
  CreateGeofenceInput,
  CreateMaintenanceItemInput,
  LogFuelInput,
  LogMaintenanceServiceInput,
  MaintenancePresetProfile,
  TrackerPresetKey,
  UpdateDeviceInput,
  UpdateGeofenceInput,
  UpdateMaintenanceItemInput,
} from './types';

// ---------------------------------------------------------------------------
// Query Keys
// ---------------------------------------------------------------------------

export const queryKeys = {
  devices: {
    all: ['devices'] as const,
    fuelLogs: (deviceId: number, limit?: number) =>
      ['devices', deviceId, 'fuelLogs', limit] as const,
    commands: (deviceId: number, limit?: number) =>
      ['devices', deviceId, 'commands', limit] as const,
    summary: (deviceId: number, from: string, to: string) =>
      ['devices', deviceId, 'summary', from, to] as const,
    trips: (deviceId: number, from: string, to: string) =>
      ['devices', deviceId, 'trips', from, to] as const,
    positions: (
      deviceId: number,
      from: string,
      to: string,
      limit?: number,
      after?: number,
    ) => ['devices', deviceId, 'positions', from, to, limit, after] as const,
    positionsBatch: (
      deviceId: number,
      ranges: Array<{ id: string; from: string; to: string }>,
      limitPerRange?: number,
    ) =>
      [
        'devices',
        deviceId,
        'positionsBatch',
        ranges.map((r) => `${r.id}:${r.from}:${r.to}`).join('|'),
        limitPerRange,
      ] as const,
    maintenance: (deviceId: number) =>
      ['devices', deviceId, 'maintenance'] as const,
    maintenanceLogs: (deviceId: number, limit?: number) =>
      ['devices', deviceId, 'maintenanceLogs', limit] as const,
    maintenanceSpecs: (deviceId: number) =>
      ['devices', deviceId, 'maintenanceSpecs'] as const,
  },
  geofences: {
    all: ['geofences'] as const,
  },
  alerts: {
    unacknowledged: ['alerts', 'unacknowledged'] as const,
  },
  share: {
    byToken: (token: string) => ['share', token] as const,
  },
};

// ---------------------------------------------------------------------------
// Devices & Fuel
// ---------------------------------------------------------------------------

export function useDevicesQuery(
  options?: Omit<UseQueryOptions<ApiDevice[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.devices.all,
    queryFn: devicesApi.list,
    ...options,
  });
}

export function useBindDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BindDeviceInput) => devicesApi.bind(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
    },
  });
}

export function useUpdateDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateDeviceInput }) =>
      devicesApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
    },
  });
}

export function useDeleteDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: number) => devicesApi.remove(deviceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
    },
  });
}

export function useFuelLogsQuery(
  deviceId: number | null | undefined,
  limit = 50,
  options?: Omit<
    UseQueryOptions<ApiFuelLogsResponse>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: queryKeys.devices.fuelLogs(deviceId ?? 0, limit),
    queryFn: () => devicesApi.listFuelLogs(deviceId!, limit),
    enabled: Boolean(deviceId) && (options?.enabled ?? true),
    ...options,
  });
}

export function useDeleteFuelLogMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      logId,
    }: {
      deviceId: number;
      logId: number;
    }) => devicesApi.deleteFuelLog(deviceId, logId),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'fuelLogs'],
      });
    },
  });
}

export function useLogFuelMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      payload,
    }: {
      deviceId: number;
      payload: LogFuelInput;
    }) => devicesApi.logFuel(deviceId, payload),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'fuelLogs'],
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export function useCommandsQuery(
  deviceId: number | null | undefined,
  limit = 50,
  options?: Omit<
    UseQueryOptions<{ items: ApiCommand[]; nextCursor: number | null }>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: queryKeys.devices.commands(deviceId ?? 0, limit),
    queryFn: () => commandsApi.list(deviceId!, limit),
    enabled: Boolean(deviceId) && (options?.enabled ?? true),
    ...options,
  });
}

export function useSendCommandMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      commandType,
      params,
    }: {
      deviceId: number;
      commandType: CobanCommandType;
      params?: Record<string, unknown>;
    }) => commandsApi.send(deviceId, commandType, params),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'commands'],
      });
    },
  });
}

export function useApplyPresetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      preset,
    }: {
      deviceId: number;
      preset: TrackerPresetKey;
    }) => commandsApi.applyPreset(deviceId, preset),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'commands'],
      });
    },
  });
}

export function useRetryCommandMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      commandId,
    }: {
      deviceId: number;
      commandId: number;
    }) => commandsApi.retry(deviceId, commandId),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'commands'],
      });
    },
  });
}

export function useCancelCommandMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      commandId,
    }: {
      deviceId: number;
      commandId: number;
    }) => commandsApi.cancel(deviceId, commandId),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'commands'],
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Geofences & Alerts
// ---------------------------------------------------------------------------

export function useGeofencesQuery(
  options?: Omit<UseQueryOptions<ApiGeofence[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.geofences.all,
    queryFn: geofencesApi.list,
    ...options,
  });
}

export function useCreateGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateGeofenceInput) => geofencesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.geofences.all });
    },
  });
}

export function useUpdateGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateGeofenceInput;
    }) => geofencesApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.geofences.all });
    },
  });
}

export function useDeleteGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (geofenceId: number) => geofencesApi.remove(geofenceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.geofences.all });
    },
  });
}

export function useAlertsQuery(
  options?: Omit<
    UseQueryOptions<{ items: ApiAlert[] }>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: queryKeys.alerts.unacknowledged,
    queryFn: alertsApi.listUnacknowledged,
    ...options,
  });
}

export function useAckAlertMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alertId: number) => alertsApi.acknowledge(alertId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alerts.unacknowledged,
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Reports, Trips & Positions
// ---------------------------------------------------------------------------

export function useSummaryReportQuery(
  deviceId: number | null | undefined,
  from: string,
  to: string,
  options?: Omit<UseQueryOptions<ApiSummaryReport>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.devices.summary(deviceId ?? 0, from, to),
    queryFn: () => reportsApi.getSummary(deviceId!, from, to),
    enabled: Boolean(deviceId && from && to) && (options?.enabled ?? true),
    ...options,
  });
}

export function useTripsQuery(
  deviceId: number | null | undefined,
  from: string,
  to: string,
  options?: Omit<UseQueryOptions<ApiTripsResponse>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.devices.trips(deviceId ?? 0, from, to),
    queryFn: () => reportsApi.getTrips(deviceId!, from, to),
    enabled: Boolean(deviceId && from && to) && (options?.enabled ?? true),
    ...options,
  });
}

export function usePositionsQuery(
  deviceId: number | null | undefined,
  from: string,
  to: string,
  limit = 1000,
  after?: number,
  options?: Omit<
    UseQueryOptions<{ items: ApiPosition[]; nextCursor: number | null }>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: queryKeys.devices.positions(
      deviceId ?? 0,
      from,
      to,
      limit,
      after,
    ),
    queryFn: () => reportsApi.getPositions(deviceId!, from, to, limit, after),
    enabled: Boolean(deviceId && from && to) && (options?.enabled ?? true),
    ...options,
  });
}

// ---------------------------------------------------------------------------
// Maintenance
// ---------------------------------------------------------------------------

export function usePositionsBatchQuery(
  deviceId: number | null | undefined,
  ranges: Array<{ id: string; from: string; to: string }>,
  limitPerRange = 1000,
) {
  return useQuery({
    queryKey: queryKeys.devices.positionsBatch(
      deviceId ?? 0,
      ranges,
      limitPerRange,
    ),
    queryFn: () =>
      reportsApi.getPositionsBatch(deviceId!, ranges, limitPerRange),
    enabled: Boolean(deviceId && ranges.length > 0),
  });
}

export function useMaintenanceQuery(
  deviceId: number | null | undefined,
  options?: Omit<
    UseQueryOptions<ApiMaintenanceSummary>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: queryKeys.devices.maintenance(deviceId ?? 0),
    queryFn: () => maintenanceApi.getSummary(deviceId!),
    enabled: Boolean(deviceId) && (options?.enabled ?? true),
    ...options,
  });
}

export function useMaintenanceLogsQuery(
  deviceId: number | null | undefined,
  limit = 30,
  options?: Omit<UseQueryOptions<ApiMaintenanceLog[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.devices.maintenanceLogs(deviceId ?? 0, limit),
    queryFn: () => maintenanceApi.listLogs(deviceId!, limit),
    enabled: Boolean(deviceId) && (options?.enabled ?? true),
    ...options,
  });
}

export function useMaintenanceSpecsQuery(
  deviceId: number | null | undefined,
  options?: Omit<UseQueryOptions<import('./types').ApiMaintenanceSpecs>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.devices.maintenanceSpecs(deviceId ?? 0),
    queryFn: () => maintenanceApi.getSpecs(deviceId!),
    enabled: Boolean(deviceId) && (options?.enabled ?? true),
    retry: false,
    ...options,
  });
}

export function useSeedMaintenancePresetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      profile,
    }: {
      deviceId: number;
      profile?: MaintenancePresetProfile;
    }) => maintenanceApi.seedPreset(deviceId, profile),
    onSuccess: (summary, { deviceId }) => {
      queryClient.setQueryData(
        queryKeys.devices.maintenance(deviceId),
        summary,
      );
    },
  });
}

export function useCreateMaintenanceItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      payload,
    }: {
      deviceId: number;
      payload: CreateMaintenanceItemInput;
    }) => maintenanceApi.createItem(deviceId, payload),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.devices.maintenance(deviceId),
      });
    },
  });
}

export function useUpdateMaintenanceItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      itemId,
      payload,
    }: {
      deviceId: number;
      itemId: number;
      payload: UpdateMaintenanceItemInput;
    }) => maintenanceApi.updateItem(deviceId, itemId, payload),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.devices.maintenance(deviceId),
      });
    },
  });
}

export function useDeleteMaintenanceItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      itemId,
    }: {
      deviceId: number;
      itemId: number;
    }) => maintenanceApi.deleteItem(deviceId, itemId),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.devices.maintenance(deviceId),
      });
    },
  });
}

export function useLogMaintenanceServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deviceId,
      itemId,
      payload,
    }: {
      deviceId: number;
      itemId: number;
      payload: LogMaintenanceServiceInput;
    }) => maintenanceApi.logService(deviceId, itemId, payload),
    onSuccess: (_, { deviceId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.devices.maintenance(deviceId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['devices', deviceId, 'maintenanceLogs'],
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Public Share
// ---------------------------------------------------------------------------

export function usePublicShareQuery(
  token: string | null | undefined,
  options?: Omit<UseQueryOptions<ApiPublicShare>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: queryKeys.share.byToken(token ?? ''),
    queryFn: () => shareApi.getPublic(token!),
    enabled: Boolean(token) && (options?.enabled ?? true),
    ...options,
  });
}
