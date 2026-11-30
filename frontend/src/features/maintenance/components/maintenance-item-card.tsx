'use client';

import { Trash2 } from 'lucide-react';
import type { ApiMaintenanceItem } from '@/lib/api';

const STATUS_BADGE_CLASSES: Record<ApiMaintenanceItem['status'], string> = {
  overdue: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  due_soon: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unconfigured: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40',
};

const PROGRESS_BAR_CLASSES: Record<ApiMaintenanceItem['status'], string> = {
  overdue: 'bg-rose-500',
  due_soon: 'bg-amber-400',
  ok: 'bg-emerald-400',
  unconfigured: 'bg-zinc-600',
};

interface MaintenanceItemCardProps {
  item: ApiMaintenanceItem;
  compact?: boolean;
  onOpenLogForm: (item: ApiMaintenanceItem) => void;
  onDeleteItem: (itemId: number) => void;
}

export function MaintenanceItemCard({
  item,
  compact = false,
  onOpenLogForm,
  onDeleteItem,
}: MaintenanceItemCardProps) {
  return (
    <div
      className={`rounded-xl border border-zinc-800 ${
        compact ? 'bg-zinc-900/40 p-3' : 'bg-[#0d1117] p-4'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`font-bold text-zinc-100 ${compact ? 'text-xs' : 'text-sm'}`}
            >
              {item.name}
            </span>
            <span
              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE_CLASSES[item.status]}`}
            >
              {item.status.replace('_', ' ')}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {item.intervalKm
              ? `Every ${item.intervalKm.toLocaleString()} km`
              : ''}
            {item.intervalKm && item.intervalMonths ? ' · ' : ''}
            {item.intervalMonths ? `Every ${item.intervalMonths} mo` : ''}
            {item.lastServiceKm != null
              ? ` · Last: ${item.lastServiceKm.toLocaleString()} km`
              : ''}
            {item.lastServiceAt
              ? ` (${new Date(item.lastServiceAt).toLocaleDateString()})`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenLogForm(item)}
            className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-cyan-500/40 hover:text-cyan-300"
          >
            {item.status === 'unconfigured' ? 'Set Last' : 'Log Done'}
          </button>
          <button
            type="button"
            onClick={() => onDeleteItem(item.id)}
            aria-label={`Delete ${item.name}`}
            className="cursor-pointer rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {item.status !== 'unconfigured' && (
        <div className="mt-3">
          <div className="font-mono-tabular flex items-center justify-between text-[11px] text-zinc-400">
            <span>
              {item.remainingKm != null
                ? item.remainingKm <= 0
                  ? `${Math.abs(Math.round(item.remainingKm))} km overdue`
                  : `${Math.round(item.remainingKm).toLocaleString()} km left (due ${item.nextDueKm?.toLocaleString()} km)`
                : 'Time-based'}
            </span>
            <span>
              {item.remainingDays != null
                ? item.remainingDays <= 0
                  ? `${Math.abs(item.remainingDays)}d overdue`
                  : `${item.remainingDays}d left`
                : ''}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full ${PROGRESS_BAR_CLASSES[item.status]}`}
              style={{ width: `${Math.max(4, Math.min(100, item.progressPct))}%` }}
            />
          </div>
        </div>
      )}

      {item.notes && (
        <p className="mt-2 text-[11px] text-zinc-500">{item.notes}</p>
      )}
    </div>
  );
}
