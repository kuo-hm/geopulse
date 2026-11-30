'use client';

import type { TripLogRow } from '@/lib/api';
import type { ReportPeriodDays } from '../reports-utils';

interface TripLogTableProps {
  rows: TripLogRow[];
  periodDays: ReportPeriodDays;
}

export function TripLogTable({ rows, periodDays }: TripLogTableProps) {
  return (
    <div className="mt-5 rounded-xl border border-zinc-800/80 bg-[#121419] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Trip &amp; Stop Log</h2>
        <span className="text-xs text-zinc-500">{rows.length} entries</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-800 text-zinc-400">
              <th className="pb-3 font-medium">Start Time</th>
              <th className="pb-3 font-medium">End Time</th>
              <th className="pb-3 font-medium">Origin &rarr; Destination</th>
              <th className="pb-3 font-medium">Distance</th>
              <th className="pb-3 font-medium">Avg/Max Speed</th>
              <th className="pb-3 font-medium">Fuel Used</th>
              <th className="pb-3 font-medium">Duration</th>
              <th className="pb-3 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-zinc-500">
                  No recorded trips for this vehicle in the last {periodDays}{' '}
                  days.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-zinc-900/50">
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.startTime}
                  </td>
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.endTime}
                  </td>
                  <td className="py-3 text-zinc-100">{row.route}</td>
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.distanceKm.toFixed(1)} km
                  </td>
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.avgSpeed} / {row.maxSpeed} km/h
                  </td>
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.fuelUsedL.toFixed(1)} L
                  </td>
                  <td className="font-mono-tabular py-3 text-zinc-300">
                    {row.duration}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`inline-block rounded-md border px-2.5 py-0.5 text-[11px] font-medium ${
                        row.status === 'Completed'
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-zinc-700 bg-zinc-800/80 text-zinc-300'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
