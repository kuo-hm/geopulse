export function formatDurationMinutes(minutes: number): string {
  const totalMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

export function formatShortTime(isoTimestamp: string, hour12?: boolean): string {
  const parsedDate = new Date(isoTimestamp);
  if (Number.isNaN(parsedDate.getTime())) return '--:--';
  return parsedDate.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    ...(hour12 !== undefined ? { hour12 } : {}),
  });
}

export function formatDateTime(isoTimestamp: string): string {
  const parsedDate = new Date(isoTimestamp);
  if (Number.isNaN(parsedDate.getTime())) return isoTimestamp;
  return parsedDate.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatShortDateRange(fromIso: string, toIso: string): string {
  const startDate = new Date(fromIso);
  const endDate = new Date(toIso);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return 'Selected Range';
  }
  const startText = startDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const endText = endDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startText} – ${endText}`;
}

export function formatReportInterval(seconds: number | null | undefined): string {
  const resolvedSeconds = seconds ?? 30;
  if (resolvedSeconds >= 3600 && resolvedSeconds % 3600 === 0) {
    return `${resolvedSeconds / 3600}h`;
  }
  if (resolvedSeconds >= 60 && resolvedSeconds % 60 === 0) {
    return `${resolvedSeconds / 60}m`;
  }
  return `${resolvedSeconds}s`;
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value).replace(/"/g, '""');
  return `"${text}"`;
}
