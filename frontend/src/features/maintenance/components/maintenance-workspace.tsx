'use client';

import { useState } from 'react';
import { BookOpen, History, Plus, Wrench } from 'lucide-react';
import type {
  ApiMaintenanceItem,
  CreateMaintenanceItemInput,
  LogMaintenanceServiceInput,
  MaintenancePresetProfile,
} from '@/lib/api';
import {
  useCreateMaintenanceItemMutation,
  useDeleteMaintenanceItemMutation,
  useLogMaintenanceServiceMutation,
  useMaintenanceLogsQuery,
  useMaintenanceQuery,
  useMaintenanceSpecsQuery,
  useSeedMaintenancePresetMutation,
} from '@/lib/api';
import { VOGE_CU525_SPEC_GROUPS } from '../voge-cu525-specs';
import { CustomItemForm } from './custom-item-form';
import { MaintenanceItemCard } from './maintenance-item-card';
import { ServiceLogForm } from './service-log-form';

export type MaintenanceTabKey = 'schedule' | 'history' | 'specs';

interface MaintenanceWorkspaceProps {
  deviceId: number | undefined;
  fallbackOdometerKm?: number;
  compact?: boolean;
}

export function MaintenanceWorkspace({
  deviceId,
  fallbackOdometerKm = 0,
  compact = false,
}: MaintenanceWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<MaintenanceTabKey>('schedule');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [activeLoggingItem, setActiveLoggingItem] =
    useState<ApiMaintenanceItem | null>(null);

  const {
    data: summary = null,
    isLoading: isSummaryLoading,
    error: summaryError,
  } = useMaintenanceQuery(deviceId);

  const { data: serviceLogs = [], isLoading: isLogsLoading } =
    useMaintenanceLogsQuery(deviceId, compact ? 30 : 50);

  const { data: specsData } = useMaintenanceSpecsQuery(deviceId);
  const specGroups = specsData?.groups?.length ? specsData.groups : VOGE_CU525_SPEC_GROUPS;

  const seedPresetMutation = useSeedMaintenancePresetMutation();
  const logServiceMutation = useLogMaintenanceServiceMutation();
  const createItemMutation = useCreateMaintenanceItemMutation();
  const deleteItemMutation = useDeleteMaintenanceItemMutation();

  const isLoading = isSummaryLoading || isLogsLoading;
  const isMutating =
    seedPresetMutation.isPending ||
    logServiceMutation.isPending ||
    createItemMutation.isPending ||
    deleteItemMutation.isPending;

  const activeError =
    validationError ??
    (seedPresetMutation.error instanceof Error
      ? seedPresetMutation.error.message
      : null) ??
    (logServiceMutation.error instanceof Error
      ? logServiceMutation.error.message
      : null) ??
    (createItemMutation.error instanceof Error
      ? createItemMutation.error.message
      : null) ??
    (deleteItemMutation.error instanceof Error
      ? deleteItemMutation.error.message
      : null) ??
    (summaryError instanceof Error ? summaryError.message : null);

  const resolvedOdometerKm = summary?.odometerKm ?? fallbackOdometerKm;

  const handleSeedPreset = async (profile: MaintenancePresetProfile) => {
    if (!deviceId) return;
    setValidationError(null);
    await seedPresetMutation
      .mutateAsync({ deviceId, profile })
      .catch(() => undefined);
  };

  const handleCreateCustomItem = async (
    payload: CreateMaintenanceItemInput,
  ) => {
    if (!deviceId) return;
    try {
      await createItemMutation.mutateAsync({ deviceId, payload });
      setIsAddFormOpen(false);
    } catch {
      // Handled via mutation error banner
    }
  };

  const handleLogService = async (payload: LogMaintenanceServiceInput) => {
    if (!deviceId || !activeLoggingItem) return;
    try {
      await logServiceMutation.mutateAsync({
        deviceId,
        itemId: activeLoggingItem.id,
        payload,
      });
      setActiveLoggingItem(null);
    } catch {
      // Handled via mutation error banner
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!deviceId) return;
    setValidationError(null);
    await deleteItemMutation
      .mutateAsync({ deviceId, itemId })
      .catch(() => undefined);
  };

  return (
    <div className="space-y-4">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 ${
          compact
            ? 'border-b border-zinc-800 pb-3'
            : 'rounded-xl border border-zinc-800 bg-[#0d1117] px-4 py-3'
        }`}
      >
        <div className="flex items-center gap-2">
          {(
            [
              ['schedule', 'Schedule', Wrench],
              [
                'history',
                compact ? 'History' : 'Service History',
                History,
              ],
              [
                'specs',
                compact ? 'CU525 Specs' : 'Voge CU525 Specs',
                BookOpen,
              ],
            ] as const
          ).map(([tabKey, tabLabel, TabIcon]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === tabKey
                  ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-300'
                  : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
              }`}
            >
              <TabIcon className="h-3.5 w-3.5" />
              {tabLabel}
            </button>
          ))}
        </div>

        {activeTab === 'schedule' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isMutating || !deviceId}
              onClick={() => void handleSeedPreset('voge_cu525_belt')}
              className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50"
            >
              Load Voge CU525 (Belt)
            </button>
            <button
              type="button"
              disabled={isMutating || !deviceId}
              onClick={() => void handleSeedPreset('voge_cu525_chain')}
              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
            >
              Chain Variant
            </button>
            <button
              type="button"
              disabled={!deviceId}
              onClick={() => setIsAddFormOpen((open) => !open)}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Custom Item
            </button>
          </div>
        )}
      </div>

      {activeError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {activeError}
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-3">
          {isAddFormOpen && (
            <CustomItemForm
              busy={isMutating}
              onSubmit={handleCreateCustomItem}
              onCancel={() => setIsAddFormOpen(false)}
              onValidationError={setValidationError}
            />
          )}

          {activeLoggingItem && (
            <ServiceLogForm
              key={activeLoggingItem.id}
              item={activeLoggingItem}
              defaultOdometerKm={resolvedOdometerKm}
              busy={isMutating}
              onSubmit={handleLogService}
              onCancel={() => setActiveLoggingItem(null)}
              onValidationError={setValidationError}
            />
          )}

          {isLoading ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              Loading maintenance schedule...
            </p>
          ) : !summary || summary.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-700 bg-[#0d1117] p-8 text-center text-xs text-zinc-400">
              No maintenance items yet. Click{' '}
              <span className="font-semibold text-cyan-300">
                Load Voge CU525 (Belt)
              </span>{' '}
              above to populate the official schedule.
            </div>
          ) : (
            <div
              className={
                compact
                  ? 'space-y-2'
                  : 'grid grid-cols-1 gap-3 md:grid-cols-2'
              }
            >
              {summary.items
                .filter((maintenanceItem) => maintenanceItem.enabled)
                .map((maintenanceItem) => (
                  <MaintenanceItemCard
                    key={maintenanceItem.id}
                    item={maintenanceItem}
                    compact={compact}
                    onOpenLogForm={(selectedItem) =>
                      setActiveLoggingItem(selectedItem)
                    }
                    onDeleteItem={(itemId) => void handleDeleteItem(itemId)}
                  />
                ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-2">
          {serviceLogs.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-[#0d1117] py-10 text-center text-xs text-zinc-500">
              No service history logged yet.
            </div>
          ) : (
            serviceLogs.map((serviceLog) => (
              <div
                key={serviceLog.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#0d1117] px-4 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    {serviceLog.itemName}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {new Date(serviceLog.serviceAt).toLocaleDateString()} ·{' '}
                    <span className="font-mono-tabular text-cyan-300">
                      {serviceLog.serviceKm.toLocaleString()} km
                    </span>
                    {serviceLog.notes ? ` · ${serviceLog.notes}` : ''}
                  </div>
                </div>
                {serviceLog.cost != null && (
                  <span className="font-mono-tabular text-sm font-semibold text-emerald-300">
                    {serviceLog.cost.toFixed(2)}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'specs' && (
        <div
          className={
            compact
              ? 'space-y-3'
              : 'grid grid-cols-1 gap-4 md:grid-cols-2'
          }
        >
          {specGroups.map((specGroup) => (
            <div
              key={specGroup.title}
              className="rounded-xl border border-zinc-800 bg-[#0d1117] p-4"
            >
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                {specGroup.title}
              </h4>
              <div className="divide-y divide-zinc-800/80">
                {specGroup.rows.map((specRow) => (
                  <div
                    key={specRow.label}
                    className="flex items-center justify-between gap-4 py-2 text-xs"
                  >
                    <span className="text-zinc-400">{specRow.label}</span>
                    <span className="font-mono-tabular text-right text-zinc-100">
                      {specRow.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
