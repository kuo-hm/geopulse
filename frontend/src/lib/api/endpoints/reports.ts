import { API_BASE, http } from "../client";
import type {
  ApiPosition,
  ApiSummaryReport,
  ApiTripsResponse,
} from "../types";

export const reportsApi = {
  getSummary: (deviceId: number, from: string, to: string) => {
    const qs = new URLSearchParams({ from, to });
    return http.get<ApiSummaryReport>(
      `/devices/${deviceId}/reports/summary?${qs.toString()}`,
    );
  },

  getSummaryCsvUrl: (deviceId: number, from: string, to: string) => {
    const qs = new URLSearchParams({ from, to, format: "csv" });
    return `${API_BASE}/devices/${deviceId}/reports/summary?${qs.toString()}`;
  },

  getTrips: (deviceId: number, from: string, to: string) => {
    const qs = new URLSearchParams({ from, to });
    return http.get<ApiTripsResponse>(
      `/devices/${deviceId}/trips?${qs.toString()}`,
    );
  },

  getPositions: (
    deviceId: number,
    from: string,
    to: string,
    limit = 1000,
    after?: number,
  ) => {
    const qs = new URLSearchParams({
      from,
      to,
      limit: String(limit),
      ...(after !== undefined ? { after: String(after) } : {}),
    });
    return http.get<{ items: ApiPosition[]; nextCursor: number | null }>(
      `/devices/${deviceId}/positions?${qs.toString()}`,
    );
  },

  getPositionsBatch: (
    deviceId: number,
    ranges: Array<{ id: string; from: string; to: string }>,
    limitPerRange = 1000,
  ) =>
    http.post<{
      deviceId: number;
      tracks: Array<{
        id: string;
        from: string;
        to: string;
        items: ApiPosition[];
      }>;
    }>(`/devices/${deviceId}/positions/batch`, { ranges, limitPerRange }),
};
