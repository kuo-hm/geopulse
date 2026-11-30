import { describe, expect, it } from 'vitest';
import { computeMaintenanceStatus, VOGE_CU525_PRESETS } from './voge-cu525-presets.js';

describe('Voge CU525 Maintenance Presets & Status', () => {
  it('includes belt drive (5,000 km) in belt preset and excludes chain items', () => {
    const beltKeys = VOGE_CU525_PRESETS.voge_cu525_belt.map((i) => i.key);
    expect(beltKeys).toContain('drive_belt');
    expect(beltKeys).toContain('engine_oil_filter');
    expect(beltKeys).not.toContain('drive_chain_lube');
    const belt = VOGE_CU525_PRESETS.voge_cu525_belt.find((i) => i.key === 'drive_belt');
    expect(belt?.intervalKm).toBe(5000);
    expect(VOGE_CU525_PRESETS.voge_cu525).toEqual(VOGE_CU525_PRESETS.voge_cu525_belt);
  });

  it('returns unconfigured when neither lastServiceKm nor lastServiceAt is set', () => {
    const state = computeMaintenanceStatus(
      {
        intervalKm: 6000,
        intervalMonths: 12,
        warnBeforeKm: 500,
        warnBeforeDays: 14,
        lastServiceKm: null,
        lastServiceAt: null,
      },
      12500,
      new Date('2026-06-01T00:00:00Z'),
    );
    expect(state.status).toBe('unconfigured');
    expect(state.progressPct).toBe(0);
  });

  it('flags due_soon and overdue based on odometer km', () => {
    const base = {
      intervalKm: 6000,
      intervalMonths: 12,
      warnBeforeKm: 500,
      warnBeforeDays: 14,
      lastServiceKm: 10000,
      lastServiceAt: new Date('2026-05-01T00:00:00Z'),
    };
    const now = new Date('2026-06-01T00:00:00Z');

    const ok = computeMaintenanceStatus(base, 12000, now);
    expect(ok.status).toBe('ok');
    expect(ok.nextDueKm).toBe(16000);
    expect(ok.remainingKm).toBe(4000);

    const dueSoon = computeMaintenanceStatus(base, 15600, now);
    expect(dueSoon.status).toBe('due_soon');
    expect(dueSoon.remainingKm).toBe(400);

    const overdue = computeMaintenanceStatus(base, 16250, now);
    expect(overdue.status).toBe('overdue');
    expect(overdue.remainingKm).toBe(-250);
    expect(overdue.progressPct).toBe(100);
  });

  it('flags overdue by time even when km are still OK (whichever comes first)', () => {
    const state = computeMaintenanceStatus(
      {
        intervalKm: 36000,
        intervalMonths: 24,
        warnBeforeKm: 1000,
        warnBeforeDays: 30,
        lastServiceKm: 1000,
        lastServiceAt: new Date('2024-01-01T00:00:00Z'),
      },
      5000,
      new Date('2026-06-01T00:00:00Z'),
    );
    expect(state.status).toBe('overdue');
    expect(state.remainingKm).toBe(32000);
    expect(state.remainingDays).toBeLessThan(0);
  });
});
