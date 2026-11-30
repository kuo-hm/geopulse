import type { MaintenanceItem } from '../../../db/schema.js';
import { computeMaintenanceStatus } from './voge-cu525-presets.js';

export type EnrichedMaintenanceItem = MaintenanceItem & ReturnType<typeof computeMaintenanceStatus>;

const STATUS_RANK = {
  overdue: 0,
  due_soon: 1,
  ok: 2,
  unconfigured: 3,
} as const;

export function enrichAndSortMaintenanceItems(
  items: MaintenanceItem[],
  odometerKm: number,
  now = new Date(),
): EnrichedMaintenanceItem[] {
  return items
    .map((item) => ({
      ...item,
      ...computeMaintenanceStatus(item, odometerKm, now),
    }))
    .sort((a, b) => {
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      if (a.progressPct !== b.progressPct) return b.progressPct - a.progressPct;
      return a.id - b.id;
    });
}
