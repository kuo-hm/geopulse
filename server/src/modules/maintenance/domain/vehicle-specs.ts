export interface SpecRow {
  label: string;
  value: string;
}

export interface SpecGroup {
  title: string;
  rows: SpecRow[];
}

export interface ResolvedVehicleSpecs {
  profile: string;
  title: string;
  groups: SpecGroup[];
}

export const VOGE_CU525_SPEC_GROUPS: SpecGroup[] = [
  {
    title: 'Tires & Pressure (Manual pp. 7, 58)',
    rows: [
      { label: 'Front Tire Size', value: '130/90 - 16 (67H) · Rim 3.0×16' },
      { label: 'Rear Tire Size', value: '150/80 - 16 (71H) · Rim 3.5×16' },
      { label: 'Cold Pressure (F & R)', value: '32.6 PSI (2.25 bar)' },
    ],
  },
  {
    title: 'Fluids & Capacities (Manual pp. 7, 28, 50-55)',
    rows: [
      { label: 'Engine Oil Grade', value: 'API SL 10W-40+ (Winter: 5W-40 / 0W-40)' },
      { label: 'Oil Capacity', value: '2.9 L w/ filter · 2.5 L w/o · 2.7 L overhaul' },
      { label: 'Coolant', value: '1.8 L Glycol (-45°C), flush every 2 yrs' },
      { label: 'Brake Fluid', value: 'DOT 4, flush every 2 yrs' },
      { label: 'Fuel Tank & Petrol', value: '15.0 L · Sans Plomb 95+ (reserve ~2.2 L)' },
    ],
  },
  {
    title: 'Belt, Engine & Ignition (Manual pp. 7, 39, 57)',
    rows: [
      { label: 'Drive Belt', value: '1848-11M-29 (168T) · Tension 50–54 Hz' },
      { label: 'Belt Circlip Gap', value: '0.4 ± 0.3 mm' },
      { label: 'Engine', value: '494 cc Inline-Twin, 8-valve, 11.5:1, EFI' },
      { label: 'Power / Torque', value: '47 HP (35 kW) @ 8,500 rpm · 44.5 N·m @ 7,000 rpm' },
      { label: 'Top Speed / Idle', value: '160 km/h · Idle 1,300 ± 100 rpm' },
      { label: 'Spark Plug', value: 'CPR8EA-9 · Gap 0.6–0.8 mm' },
      { label: 'Valves (Cold)', value: 'In 0.16 ± 0.03 mm · Ex 0.27 ± 0.03 mm' },
    ],
  },
  {
    title: 'Electrical & Fuses (Manual pp. 22, 44, 60, 64)',
    rows: [
      { label: 'Battery', value: '12V 8Ah MF (charge <12.6V; 14.5±0.3V ≤1A)' },
      { label: 'Fuses F1–F3', value: 'F1: 30A Main · F2: 15A IGN · F3: 15A ABS9' },
      { label: 'Fuses F4–F6', value: 'F4: 25A ABS18 · F5: 10A Fan · F6: 15A Relay' },
      { label: 'USB Port', value: '18W (5V/3.4A, 9V/2A, 12V/1.5A)' },
    ],
  },
  {
    title: 'Free Play & Key Torques (Manual pp. 34-36, 38, 68)',
    rows: [
      { label: 'Throttle / Clutch Play', value: 'Throttle 2–4 mm · Clutch 10–20 mm' },
      { label: 'Rear Brake Pedal', value: '15–25 mm free play (lock nut 18 N·m)' },
      { label: 'Front Axle / Pinch', value: '70 ± 7 N·m · Pinch 22 ± 2.2 N·m' },
      { label: 'Front Caliper', value: '45 ± 4.5 N·m' },
      { label: 'Rear Axle', value: 'Left 115 ± 11.5 N·m · Right 95 ± 9.5 N·m' },
      { label: 'Swingarm Axle', value: '110 ± 11 N·m' },
    ],
  },
  {
    title: 'Dimensions & Weights (Manual pp. 4, 7)',
    rows: [
      { label: 'L × W × H / Wheelbase', value: '222.5 × 84.5 × 110.5 cm / 148 cm' },
      { label: 'Seat / Clearance', value: '71 cm / 16 cm' },
      { label: 'Weights', value: '178 kg curb · 180 kg max load · 328 kg GVW' },
    ],
  },
];

const MOTORCYCLE_GENERIC_SPEC_GROUPS: SpecGroup[] = [
  {
    title: 'Tires & Pressure (General Motorcycle)',
    rows: [
      { label: 'Front Cold Pressure', value: '32–36 PSI (2.2–2.5 bar)' },
      { label: 'Rear Cold Pressure', value: '36–42 PSI (2.5–2.9 bar)' },
      { label: 'Min Tread Depth', value: '1.6 mm (replace at 2.0 mm)' },
    ],
  },
  {
    title: 'Fluids & Service Intervals',
    rows: [
      { label: 'Engine Oil', value: '10W-40 JASO MA2 (every 5,000–6,000 km / 12 mo)' },
      { label: 'Brake Fluid', value: 'DOT 4 (flush every 24 mo)' },
      { label: 'Coolant', value: 'Silicate-free Ethylene Glycol (every 24 mo)' },
    ],
  },
  {
    title: 'Drivetrain & Electrical',
    rows: [
      { label: 'Chain Slack (if chain)', value: '25–35 mm · Lube every 500–800 km' },
      { label: 'Battery Resting', value: '12.6–12.8 V (charging 13.8–14.6 V)' },
    ],
  },
];

const CAR_GENERIC_SPEC_GROUPS: SpecGroup[] = [
  {
    title: 'Tires & Pressure (General Passenger Car)',
    rows: [
      { label: 'Cold Pressure (F & R)', value: '32–35 PSI (2.2–2.4 bar)' },
      { label: 'Min Tread Depth', value: '1.6 mm legal · 3.0 mm wet recommended' },
    ],
  },
  {
    title: 'Fluids & Service Intervals',
    rows: [
      { label: 'Engine Oil', value: '5W-30 / 5W-40 Synthetic (10,000–15,000 km / 12 mo)' },
      { label: 'Brake Fluid', value: 'DOT 4 (flush every 24 mo)' },
      { label: 'Coolant', value: 'OAT / HOAT 50:50 (every 4–5 yrs)' },
    ],
  },
  {
    title: 'Electrical',
    rows: [
      { label: 'Battery Resting', value: '12.5–12.7 V (alternator 13.8–14.5 V)' },
    ],
  },
];

export function resolveVehicleSpecs(
  fuelProfile?: string | null,
  vehicleType?: string | null,
): ResolvedVehicleSpecs {
  if (fuelProfile === 'car_generic' || (fuelProfile !== 'voge_cu525' && vehicleType === 'car')) {
    return {
      profile: 'car_generic',
      title: 'Car Reference Specs',
      groups: CAR_GENERIC_SPEC_GROUPS,
    };
  }
  if (fuelProfile === 'motorcycle_generic') {
    return {
      profile: 'motorcycle_generic',
      title: 'Motorcycle Reference Specs',
      groups: MOTORCYCLE_GENERIC_SPEC_GROUPS,
    };
  }
  return {
    profile: 'voge_cu525',
    title: 'Voge CU525 Factory Specs',
    groups: VOGE_CU525_SPEC_GROUPS,
  };
}
