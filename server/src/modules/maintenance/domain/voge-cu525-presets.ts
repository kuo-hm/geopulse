import type { MaintenanceItem } from '../../../db/schema.js';

export type MaintenanceCategory =
  | 'engine'
  | 'drivetrain'
  | 'brakes'
  | 'fluids'
  | 'chassis'
  | 'electrical'
  | 'other';
export type MaintenanceStatus = 'unconfigured' | 'ok' | 'due_soon' | 'overdue';

export type MaintenancePresetProfile = 'voge_cu525' | 'voge_cu525_belt' | 'voge_cu525_chain';

export interface MaintenancePresetTemplate {
  key: string;
  name: string;
  category: MaintenanceCategory;
  intervalKm: number | null;
  intervalMonths: number | null;
  warnBeforeKm: number;
  warnBeforeDays: number;
  notes: string;
}

const SHARED_VOGE_CU525_ITEMS: MaintenancePresetTemplate[] = [
  {
    key: 'engine_oil_filter',
    name: 'Engine Oil & Oil Filter Replacement',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'API SL 10W-40+; 2.9L w/ filter (2.5L w/o); replace drain bolt + copper washer (Manual pp. 49-51, 65)',
  },
  {
    key: 'break_in_service',
    name: 'Initial Break-In Service (1,000 km)',
    category: 'engine',
    intervalKm: 1000,
    intervalMonths: 3,
    warnBeforeKm: 150,
    warnBeforeDays: 7,
    notes:
      'One-time break-in: replace oil & filter (2.9L 10W-40), check belt tension (50-54 Hz), idle (1,300±100 rpm), and critical bolt torques (Manual p. 65)',
  },
  {
    key: 'fuel_filter_secondary',
    name: 'Secondary Fuel Filter Replacement',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Inline filter under fuel tank; replace every 6,000 km (p. 63 caution notes 5,000 km in dusty/poor-fuel areas) (Manual pp. 63, 65)',
  },
  {
    key: 'air_filter_clean',
    name: 'Air Filter Inspection & Cleaning',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Under driver seat; blow low-pressure air from metallic-net side; sooner in dusty areas (Manual pp. 46, 65)',
  },
  {
    key: 'air_filter_replace',
    name: 'Air Filter Element Replacement',
    category: 'engine',
    intervalKm: 12000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes: 'Replace paper air filter element (at 13k, 25k, 37k km) (Manual pp. 46, 65)',
  },
  {
    key: 'valve_clearance',
    name: 'Valve Clearance Inspection & Adjust',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Cold check: Intake 0.16 ± 0.03 mm, Exhaust 0.27 ± 0.03 mm; adjust shims if out of spec (Manual pp. 7, 65)',
  },
  {
    key: 'spark_plugs',
    name: 'Spark Plugs Replacement',
    category: 'engine',
    intervalKm: 18000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      'NGK CPR8EA-9 (2x), gap 0.6-0.8 mm; inspect every 6,000 km, replace every 18,000 km (Manual pp. 7, 65)',
  },
  {
    key: 'throttle_body',
    name: 'Throttle Body & Idle Inspection/Clean',
    category: 'engine',
    intervalKm: 18000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes: 'Clean throttle body and verify idle 1,300 ± 100 rpm (at 19k, 37k km) (Manual pp. 7, 65)',
  },
  {
    key: 'fuel_coolant_hoses',
    name: 'Fuel, EVAP & Radiator Hoses Inspection',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Inspect fuel lines, EVAP/breather hoses, and radiator hoses for cracks, hardening, or leaks; replace every 4 years (Manual p. 65)',
  },
  {
    key: 'brake_pads',
    name: 'Brake Pads & Discs Inspection / Replace',
    category: 'brakes',
    intervalKm: 18000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      'Inspect every 6,000 km; replace in pairs when friction material nears wear groove (~1.5-2 mm) or at 18,000 km (Manual pp. 62, 65)',
  },
  {
    key: 'brake_fluid',
    name: 'Brake Fluid Flush (DOT 4)',
    category: 'fluids',
    intervalKm: null,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      'DOT 4; inspect reservoir level every 6,000 km, full hydraulic flush every 2 years (Manual pp. 55, 65)',
  },
  {
    key: 'coolant',
    name: 'Engine Coolant Flush',
    category: 'fluids',
    intervalKm: 36000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      '1.8L Glycol (-45°C, aluminum-safe); inspect level every 6,000 km, flush every 2 years or 36,000 km (Manual pp. 7, 54, 65)',
  },
  {
    key: 'tire_pressure_check',
    name: 'Tire Pressure, Tread & Wheel Inspection',
    category: 'chassis',
    intervalKm: 1000,
    intervalMonths: 1,
    warnBeforeKm: 200,
    warnBeforeDays: 5,
    notes:
      '32.6 PSI (2.25 bar) Front & Rear cold; Front 130/90-16, Rear 150/80-16; check TWI wear bars (Manual pp. 7, 58)',
  },
  {
    key: 'controls_cables_check',
    name: 'Throttle & Clutch Cable Free Play / Lube',
    category: 'chassis',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Throttle free play 2-4 mm; Clutch lever 10-20 mm; Rear brake pedal 15-25 mm; lube cables & pivots (Manual pp. 34-36, 65)',
  },
  {
    key: 'chassis_lubrication',
    name: 'Chassis, Pivots & Fastener Torque Check',
    category: 'chassis',
    intervalKm: 6000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Lithium grease on wheel/swingarm/shock bearings, levers & side stand; check axle torques (Front 70 N·m, Rear Left 115 N·m / Right 95 N·m) (Manual pp. 43, 65, 68)',
  },
  {
    key: 'steering_head_bearings',
    name: 'Steering Head Bearings Inspection / Repack',
    category: 'chassis',
    intervalKm: 18000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      'Check for play or center-notching every 6,000 km; clean & repack with lithium grease every 18,000 km (Manual p. 65)',
  },
  {
    key: 'fork_oil_seals',
    name: 'Front Fork Oil & Dust Seals Service',
    category: 'chassis',
    intervalKm: 24000,
    intervalMonths: 24,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes:
      'Inspect USD fork tubes & seals for oil weeping every 6,000 km; replace fork oil & worn seals every 24,000 km / 2 years (Manual p. 65)',
  },
  {
    key: 'battery_charging_check',
    name: 'Battery & Charging Voltage Inspection',
    category: 'electrical',
    intervalKm: 6000,
    intervalMonths: 6,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      '12V 8Ah MF battery; resting voltage >12.6V (charge if <12.6V); verify charging output & clean terminals (Manual pp. 22, 60)',
  },
];

const BELT_ITEMS: MaintenancePresetTemplate[] = [
  {
    key: 'drive_belt',
    name: 'Drive Belt Inspection & Tension Check',
    category: 'drivetrain',
    intervalKm: 5000,
    intervalMonths: 12,
    warnBeforeKm: 500,
    warnBeforeDays: 14,
    notes:
      'Belt 1848-11M-29 (168T); tension 50-54 Hz (circlip gap 0.4 ± 0.3 mm); 1st check 3,000 km then every 5,000 km; wash with mild soap & water only—NEVER lube (Manual pp. 7, 39, 57)',
  },
  {
    key: 'drive_belt_replace',
    name: 'Drive Belt Replacement',
    category: 'drivetrain',
    intervalKm: 36000,
    intervalMonths: 48,
    warnBeforeKm: 2000,
    warnBeforeDays: 60,
    notes:
      'Belt 1848-11M-29 (168T); replace sooner if frayed, cracked, or damaged by gravel/sand (Manual pp. 7, 57)',
  },
];

const CHAIN_ITEMS: MaintenancePresetTemplate[] = [
  {
    key: 'drive_chain_lube',
    name: 'Driving Chain Clean, Lube & Adjust',
    category: 'drivetrain',
    intervalKm: 1000,
    intervalMonths: 3,
    warnBeforeKm: 150,
    warnBeforeDays: 7,
    notes: '520 O-ring chain (112 links); slack 15-20 mm; rear axle nut 100±10 N·m (Manual pp. 38, 56)',
  },
  {
    key: 'drive_chain_replace',
    name: 'Driving Chain Replacement',
    category: 'drivetrain',
    intervalKm: 18000,
    intervalMonths: null,
    warnBeforeKm: 1000,
    warnBeforeDays: 30,
    notes: '520 endless O-ring chain (112 links); replace at 19k, 37k km (Manual pp. 38, 65)',
  },
];

const BELT_SCHEDULE: MaintenancePresetTemplate[] = [
  SHARED_VOGE_CU525_ITEMS[0],
  ...BELT_ITEMS,
  ...SHARED_VOGE_CU525_ITEMS.slice(1),
];

export const VOGE_CU525_PRESETS: Record<MaintenancePresetProfile, MaintenancePresetTemplate[]> = {
  voge_cu525: BELT_SCHEDULE,
  voge_cu525_belt: BELT_SCHEDULE,
  voge_cu525_chain: [
    SHARED_VOGE_CU525_ITEMS[0],
    ...CHAIN_ITEMS,
    ...SHARED_VOGE_CU525_ITEMS.slice(1),
  ],
};

export interface ComputedMaintenanceState {
  status: MaintenanceStatus;
  nextDueKm: number | null;
  remainingKm: number | null;
  nextDueAt: string | null;
  remainingDays: number | null;
  progressPct: number;
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + months);
  if (result.getUTCDate() < day) {
    result.setUTCDate(0);
  }
  return result;
}

export function computeMaintenanceStatus(
  item: Pick<
    MaintenanceItem,
    | 'intervalKm'
    | 'intervalMonths'
    | 'warnBeforeKm'
    | 'warnBeforeDays'
    | 'lastServiceKm'
    | 'lastServiceAt'
  >,
  currentOdometerKm: number,
  now: Date = new Date(),
): ComputedMaintenanceState {
  const hasKmRule =
    item.intervalKm != null && item.intervalKm > 0 && item.lastServiceKm != null;
  const hasTimeRule =
    item.intervalMonths != null && item.intervalMonths > 0 && item.lastServiceAt != null;

  if (!hasKmRule && !hasTimeRule) {
    return {
      status: 'unconfigured',
      nextDueKm: null,
      remainingKm: null,
      nextDueAt: null,
      remainingDays: null,
      progressPct: 0,
    };
  }

  let nextDueKm: number | null = null;
  let remainingKm: number | null = null;
  let kmProgress = 0;
  let kmStatus: MaintenanceStatus = 'ok';

  if (hasKmRule && item.intervalKm != null && item.lastServiceKm != null) {
    nextDueKm = Number((item.lastServiceKm + item.intervalKm).toFixed(1));
    remainingKm = Number((nextDueKm - currentOdometerKm).toFixed(1));
    const usedKm = Math.max(0, currentOdometerKm - item.lastServiceKm);
    kmProgress = Math.max(0, Math.min(100, Math.round((usedKm / item.intervalKm) * 100)));

    if (remainingKm <= 0) {
      kmStatus = 'overdue';
    } else if (remainingKm <= item.warnBeforeKm) {
      kmStatus = 'due_soon';
    }
  }

  let nextDueAt: string | null = null;
  let remainingDays: number | null = null;
  let timeProgress = 0;
  let timeStatus: MaintenanceStatus = 'ok';

  if (hasTimeRule && item.intervalMonths != null && item.lastServiceAt != null) {
    const lastDate = new Date(item.lastServiceAt);
    const dueDate = addMonths(lastDate, item.intervalMonths);
    nextDueAt = dueDate.toISOString();
    const msPerDay = 86_400_000;
    remainingDays = Math.ceil((dueDate.getTime() - now.getTime()) / msPerDay);
    const totalMs = Math.max(msPerDay, dueDate.getTime() - lastDate.getTime());
    const elapsedMs = Math.max(0, now.getTime() - lastDate.getTime());
    timeProgress = Math.max(0, Math.min(100, Math.round((elapsedMs / totalMs) * 100)));

    if (remainingDays <= 0) {
      timeStatus = 'overdue';
    } else if (remainingDays <= item.warnBeforeDays) {
      timeStatus = 'due_soon';
    }
  }

  let status: MaintenanceStatus = 'ok';
  if (kmStatus === 'overdue' || timeStatus === 'overdue') {
    status = 'overdue';
  } else if (kmStatus === 'due_soon' || timeStatus === 'due_soon') {
    status = 'due_soon';
  }

  const progressPct = Math.max(kmProgress, timeProgress);

  return {
    status,
    nextDueKm,
    remainingKm,
    nextDueAt,
    remainingDays,
    progressPct,
  };
}
