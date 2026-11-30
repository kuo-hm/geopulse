'use client';

import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Download } from 'lucide-react';
import { useSummaryReportQuery, useTripsQuery } from '@/lib/api';
import { formatShortDateRange } from '@/lib/utils/format';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { ReportCharts } from './components/report-charts';
import { ReportKpiCards } from './components/report-kpi-cards';
import { TripLogTable } from './components/trip-log-table';
import type { ReportPeriodDays } from './reports-utils';
import {
  buildDailyAnalyticsBuckets,
  computeReportDateRange,
  exportTripRowsToCsv,
  mapTripsToLogRows,
  REPORT_PERIOD_OPTIONS,
} from './reports-utils';

export function ReportsView() {
  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const setActiveDeviceId = useTelemetryStore(
    (state) => state.setActiveDeviceId,
  );

  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [periodDays, setPeriodDays] = useState<ReportPeriodDays>(7);

  const dateRange = useMemo(
    () => computeReportDateRange(periodDays),
    [periodDays],
  );

  const { data: summary = null } = useSummaryReportQuery(
    activeDevice?.id,
    dateRange.from,
    dateRange.to,
  );

  const { data: tripsResponse } = useTripsQuery(
    activeDevice?.id,
    dateRange.from,
    dateRange.to,
  );

  const trips = tripsResponse?.trips ?? [];

  const dailyBuckets = useMemo(
    () => buildDailyAnalyticsBuckets(trips, periodDays),
    [trips, periodDays],
  );

  const tripRows = useMemo(() => mapTripsToLogRows(trips), [trips]);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <main className="mx-auto max-w-[1440px] px-4 pb-10 pt-28 sm:px-6 sm:pt-24 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Fuel &amp; Trajectory Reports
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
              <Calendar className="h-3.5 w-3.5 text-cyan-400" />
              {formatShortDateRange(dateRange.from, dateRange.to)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#14171d] p-1">
              {REPORT_PERIOD_OPTIONS.map((daysOption) => (
                <button
                  key={daysOption}
                  type="button"
                  onClick={() => setPeriodDays(daysOption)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    periodDays === daysOption
                      ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {daysOption}d
                </button>
              ))}
            </div>

            <div className="relative">
              <select
                value={activeDevice?.id ?? ''}
                disabled={devices.length === 0}
                onChange={(event) =>
                  setActiveDeviceId(Number(event.target.value))
                }
                className="appearance-none rounded-lg border border-zinc-800 bg-[#14171d] py-2 pl-7 pr-8 text-xs font-medium text-zinc-200 outline-none hover:border-zinc-700 disabled:opacity-60"
              >
                {devices.length === 0 ? (
                  <option value="">No vehicles</option>
                ) : (
                  devices.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.name}
                    </option>
                  ))
                )}
              </select>
              <span className="pointer-events-none absolute left-2.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-400" />
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            </div>

            <button
              type="button"
              disabled={tripRows.length === 0}
              onClick={() =>
                exportTripRowsToCsv(tripRows, activeDevice?.imei ?? 'fleet')
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700/80 bg-[#1a1e26] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <ReportKpiCards summary={summary} periodDays={periodDays} />
        <ReportCharts dailyBuckets={dailyBuckets} />
        <TripLogTable rows={tripRows} periodDays={periodDays} />
      </main>
    </div>
  );
}
