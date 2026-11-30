export interface DeviceReportSummary {
  deviceId: number;
  deviceName: string;
  imei: string;
  from: Date;
  to: Date;
  totalDistanceKm: number;
  tripCount: number;
  stopCount: number;
  totalDriveMin: number;
  totalStopMin: number;
  maxSpeedKmh: number;
  estimatedFuelL: number;
  estimatedFuelCost: number;
  overspeedCount: number;
  alarmCounts: Record<string, number>;
}

export function summaryToCsv(summary: DeviceReportSummary): string {
  const headers = [
    'deviceId',
    'deviceName',
    'imei',
    'from',
    'to',
    'totalDistanceKm',
    'tripCount',
    'stopCount',
    'totalDriveMin',
    'totalStopMin',
    'maxSpeedKmh',
    'estimatedFuelL',
    'estimatedFuelCost',
    'overspeedCount',
  ];
  const values = [
    summary.deviceId,
    `"${summary.deviceName.replace(/"/g, '""')}"`,
    summary.imei,
    summary.from.toISOString(),
    summary.to.toISOString(),
    summary.totalDistanceKm,
    summary.tripCount,
    summary.stopCount,
    summary.totalDriveMin,
    summary.totalStopMin,
    summary.maxSpeedKmh,
    summary.estimatedFuelL,
    summary.estimatedFuelCost,
    summary.overspeedCount,
  ];
  return `${headers.join(',')}\n${values.join(',')}\n`;
}
