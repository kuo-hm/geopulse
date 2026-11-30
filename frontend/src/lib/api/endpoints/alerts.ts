import { http } from "../client";
import type { ApiAlert } from "../types";

export const alertsApi = {
  listUnacknowledged: () =>
    http.get<{ items: ApiAlert[] }>("/alerts?unacknowledgedOnly=true"),

  acknowledge: (alertId: number) => http.post<void>(`/alerts/${alertId}/ack`),
};
