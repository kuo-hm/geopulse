import type { ApiTripSegment, TripLogRow } from '@/lib/api';
import {
  escapeCsvCell,
  formatDurationMinutes,
  formatShortTime,
} from '@/lib/utils/format';

export type ReportPeriodDays = 7 | 14 | 30;

export const REPORT_PERIOD_OPTIONS: readonly ReportPeriodDays[] = [7, 14, 30];

export interface DailyAnalyticsBucket {
  dateKey: string;
  label: string;
  distanceKm: number;
  fuelLiters: number;
  peakSpeedKmh: number;
  driveMinutes: number;
}

export function computeReportDateRange(days: ReportPeriodDays): {
  from: string;
  to: string;
} {
  const nowMs = Date.now();
  return {
    from: new Date(nowMs - days * 24 * 3600 * 1000).toISOString(),
    to: new Date(nowMs).toISOString(),
  };
}

export function buildDailyAnalyticsBuckets(
  trips: ApiTripSegment[],
  days: ReportPeriodDays,
): DailyAnalyticsBucket[] {
  const nowMs = Date.now();
  const buckets: DailyAnalyticsBucket[] = [];

  for (let offset = days - 1; offset >= 0; offset--) {
    const dayDate = new Date(nowMs - offset * 24 * 3600 * 1000);
    const dateKey = dayDate.toISOString().slice(0, 10);
    const label =
      days <= 7
        ? dayDate.toLocaleDateString(undefined, { weekday: 'short' })
        : dayDate.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          });
    buckets.push({
      dateKey,
      label,
      distanceKm: 0,
      fuelLiters: 0,
      peakSpeedKmh: 0,
      driveMinutes: 0,
    });
  }

  for (const trip of trips) {
    const tripDateKey = new Date(trip.startTime).toISOString().slice(0, 10);
    const matchingBucket = buckets.find(
      (bucket) => bucket.dateKey === tripDateKey,
    );
    if (matchingBucket) {
      matchingBucket.distanceKm = Number(
        (matchingBucket.distanceKm + trip.distanceKm).toFixed(1),
      );
      matchingBucket.fuelLiters = Number(
        (matchingBucket.fuelLiters + trip.estimatedFuelL).toFixed(1),
      );
      matchingBucket.peakSpeedKmh = Math.max(
        matchingBucket.peakSpeedKmh,
        Math.round(trip.maxSpeedKmh),
      );
      matchingBucket.driveMinutes = Math.round(
        matchingBucket.driveMinutes + trip.durationMin,
      );
    }
  }

  return buckets;
}

export function mapTripsToLogRows(trips: ApiTripSegment[]): TripLogRow[] {
  return trips.map((trip, index) => ({
    id: `${trip.startTime}-${index}`,
    startTime: formatShortTime(trip.startTime),
    endTime: formatShortTime(trip.endTime),
    route: `${trip.startLat.toFixed(4)}, ${trip.startLon.toFixed(4)} → ${trip.endLat.toFixed(4)}, ${trip.endLon.toFixed(4)}`,
    distanceKm: Number(trip.distanceKm.toFixed(1)),
    avgSpeed: Math.round(trip.avgSpeedKmh),
    maxSpeed: Math.round(trip.maxSpeedKmh),
    fuelUsedL: Number(trip.estimatedFuelL.toFixed(1)),
    duration: formatDurationMinutes(trip.durationMin),
    status: trip.distanceKm > 0.05 ? 'Completed' : 'Idle Stop',
  }));
}

export function exportTripRowsToCsv(
  rows: TripLogRow[],
  deviceIdentifier: string,
): void {
  const csvMatrix: Array<Array<string | number>> = [
    [
      'Start Time',
      'End Time',
      'Route',
      'Distance (km)',
      'Avg/Max Speed',
      'Fuel (L)',
      'Duration',
      'Status',
    ],
    ...rows.map((row) => [
      row.startTime,
      row.endTime,
      row.route,
      row.distanceKm,
      `${row.avgSpeed} / ${row.maxSpeed} km/h`,
      row.fuelUsedL,
      row.duration,
      row.status,
    ]),
  ];

  const csvContent = csvMatrix
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = `geopulse-report-${deviceIdentifier}.csv`;
  anchor.click();
  URL.revokeObjectURL(downloadUrl);
}
