import { BadRequestException } from '@nestjs/common';
import type { Device } from '../../../db/schema.js';
import type { LogFuelInput } from '../devices.schemas.js';

export interface FuelRefillCalculation {
  nextL: number;
  litersAdded: number;
  nextPct: number;
  pricePerLiter: number;
  totalCost: number | null;
  nextAlertState: 'ok' | 'low' | 'critical';
}

export function calculateFuelRefill(
  device: Pick<
    Device,
    'fuelTankCapacityL' | 'fuelRemainingL' | 'fuelPct' | 'fuelPricePerLiter' | 'lowFuelThresholdPct'
  >,
  input: LogFuelInput,
): FuelRefillCalculation {
  const capacity = device.fuelTankCapacityL > 0 ? device.fuelTankCapacityL : 15.0;
  const prevL = device.fuelRemainingL ?? ((device.fuelPct ?? 0) / 100) * capacity;

  let nextL = prevL;
  let litersAdded = 0;

  if (input.mode === 'full_tank') {
    nextL = capacity;
    litersAdded =
      input.liters != null && input.liters > 0
        ? Number(input.liters.toFixed(2))
        : Math.max(0, Number((capacity - prevL).toFixed(2)));
  } else if (input.mode === 'add_liters') {
    if (input.liters == null || input.liters <= 0) {
      throw new BadRequestException('Provide positive liters to add');
    }
    litersAdded = Number(input.liters.toFixed(2));
    nextL = Math.min(capacity, prevL + litersAdded);
  } else if (input.mode === 'set_level') {
    if (input.liters != null) {
      nextL = Math.min(capacity, Math.max(0, input.liters));
    } else if (input.percent != null) {
      nextL = Math.min(capacity, Math.max(0, (input.percent / 100) * capacity));
    } else {
      throw new BadRequestException('Provide liters or percent for set_level');
    }
    litersAdded = Number(Math.max(0, nextL - prevL).toFixed(2));
  }

  nextL = Number(nextL.toFixed(2));
  const nextPct = Math.max(0, Math.min(100, Math.round((nextL / capacity) * 100)));
  let pricePerLiter = input.pricePerLiter ?? device.fuelPricePerLiter;
  let totalCost: number | null = null;

  if (input.totalCost != null && input.totalCost > 0) {
    totalCost = Number(input.totalCost.toFixed(2));
    if (litersAdded > 0) {
      pricePerLiter = Number((totalCost / litersAdded).toFixed(2));
    }
  } else if (litersAdded > 0) {
    totalCost = Number((litersAdded * pricePerLiter).toFixed(2));
  }

  const criticalThreshold = Math.min(10, Math.floor(device.lowFuelThresholdPct / 2));
  const nextAlertState: 'ok' | 'low' | 'critical' =
    nextPct <= criticalThreshold
      ? 'critical'
      : nextPct <= device.lowFuelThresholdPct
        ? 'low'
        : 'ok';

  return {
    nextL,
    litersAdded,
    nextPct,
    pricePerLiter,
    totalCost,
    nextAlertState,
  };
}
