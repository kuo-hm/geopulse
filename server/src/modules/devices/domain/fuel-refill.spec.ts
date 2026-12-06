import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { calculateFuelRefill } from './fuel-refill.js';

describe('calculateFuelRefill', () => {
  const baseDevice = {
    fuelTankCapacityL: 15.0,
    fuelRemainingL: 5.0,
    fuelPct: 33,
    fuelPricePerLiter: 1.5,
    lowFuelThresholdPct: 20,
  };

  it('computes full_tank refill and resets alert state to ok', () => {
    const res = calculateFuelRefill(baseDevice, { mode: 'full_tank' });
    expect(res.nextL).toBe(15);
    expect(res.litersAdded).toBe(10);
    expect(res.nextPct).toBe(100);
    expect(res.totalCost).toBe(15);
    expect(res.nextAlertState).toBe('ok');
  });

  it('caps add_liters at tank capacity and rejects missing liters', () => {
    expect(() => calculateFuelRefill(baseDevice, { mode: 'add_liters', liters: 0 })).toThrow(
      BadRequestException,
    );
    const res = calculateFuelRefill(baseDevice, { mode: 'add_liters', liters: 12 });
    expect(res.nextL).toBe(15);
    expect(res.litersAdded).toBe(12);
  });

  it('supports set_level by percent and flags critical/low fuel state', () => {
    const critical = calculateFuelRefill(baseDevice, { mode: 'set_level', percent: 8 });
    expect(critical.nextPct).toBe(8);
    expect(critical.nextAlertState).toBe('critical');
    expect(critical.totalCost).toBeNull();
  });

  it('computes pricePerLiter from manual totalCost and liters', () => {
    const res = calculateFuelRefill(baseDevice, {
      mode: 'add_liters',
      liters: 8,
      totalCost: 112,
    });
    expect(res.totalCost).toBe(112);
    expect(res.pricePerLiter).toBe(14);
  });

  it('supports full_tank with explicit pump liters and manual totalCost', () => {
    const res = calculateFuelRefill(baseDevice, {
      mode: 'full_tank',
      liters: 9.5,
      totalCost: 133,
    });
    expect(res.nextL).toBe(15);
    expect(res.litersAdded).toBe(9.5);
    expect(res.totalCost).toBe(133);
    expect(res.pricePerLiter).toBe(14);
  });
});
