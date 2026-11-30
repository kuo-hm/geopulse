'use client';

import type { ApiSummaryReport } from '@/lib/api';
import { formatDurationMinutes } from '@/lib/utils/format';
import type { ReportPeriodDays } from '../reports-utils';

interface ReportKpiCardsProps {
  summary: ApiSummaryReport | null;
  periodDays: ReportPeriodDays;
}

export function ReportKpiCards({ summary, periodDays }: ReportKpiCardsProps) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
        <div className="text-xs font-medium text-zinc-400">Total Distance</div>
        <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
          {(summary?.totalDistanceKm ?? 0).toFixed(1)} km
        </div>
        <div className="mt-1.5 text-xs font-medium text-emerald-400">
          {summary?.tripCount ?? 0} trips ({periodDays}d)
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
        <div className="text-xs font-medium text-zinc-400">Est. Fuel Used</div>
        <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
          {(summary?.estimatedFuelL ?? 0).toFixed(1)} L
        </div>
        <div className="mt-1.5 text-xs text-zinc-500">
          Est. cost: {(summary?.estimatedFuelCost ?? 0).toFixed(2)} MAD
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
        <div className="text-xs font-medium text-zinc-400">Max Speed</div>
        <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
          {Math.round(summary?.maxSpeedKmh ?? 0)} km/h
        </div>
        <div className="mt-1.5 text-xs text-zinc-500">
          Overspeed alerts: {summary?.overspeedCount ?? 0}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
        <div className="text-xs font-medium text-zinc-400">Engine Hours</div>
        <div className="font-mono-tabular mt-2 text-2xl font-bold text-white">
          {formatDurationMinutes(summary?.totalDriveMin ?? 0)}
        </div>
        <div className="mt-1.5 text-xs text-zinc-500">
          Stops: {formatDurationMinutes(summary?.totalStopMin ?? 0)}
        </div>
      </div>
    </div>
  );
}
