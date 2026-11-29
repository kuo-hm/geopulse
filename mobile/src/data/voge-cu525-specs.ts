export interface SpecGroup {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

export const VOGE_CU525_SPEC_GROUPS: SpecGroup[] = [
  {
    title: 'Tires & Pressure (Manual pp. 7, 58)',
    rows: [
      { label: 'Front Tire', value: '130/90 - 16 M/C (4PR) 67H · Hub 3.0×16' },
      { label: 'Rear Tire', value: '150/80 - 16 M/C (4PR) 71H · Hub 3.5×16' },
      { label: 'Cold Pressure (F & R)', value: '225 kPa (2.25 bar / 32.6 psi)' },
    ],
  },
  {
    title: 'Fluids & Capacities (Manual pp. 7, 28, 50-55)',
    rows: [
      { label: 'Engine Oil Grade', value: 'API SL 10W-40+ (Winter: 5W-40 / 0W-40)' },
      { label: 'Oil Capacity', value: '2.9 L w/ filter · 2.5 L w/o · 2.7 L overhaul' },
      { label: 'Coolant', value: '1.8 L Glycol (-45°C), flush every 2 yrs' },
      { label: 'Brake Fluid', value: 'DOT 4, flush every 2 yrs' },
      { label: 'Fuel Tank & Grade', value: '15.0 L · Unleaded 92#+ (low light ~2.2 L)' },
    ],
  },
  {
    title: 'Belt, Engine & Ignition (Manual pp. 7, 39, 57)',
    rows: [
      { label: 'Drive Belt', value: '1848-11M-29 (168T) · Tension 50–54 Hz' },
      { label: 'Belt Circlip Gap', value: '0.4 ± 0.3 mm' },
      { label: 'Engine', value: '494 cc Inline-Twin, 8-valve, 11.5:1, EFI' },
      { label: 'Power / Torque', value: '35 kW @ 8500 rpm · 44.5 N·m @ 7000 rpm' },
      { label: 'Idle Speed', value: '1300 ± 100 r/min' },
      { label: 'Spark Plug', value: 'CPR8EA-9 · Gap 0.6–0.8 mm' },
      { label: 'Valves (Cold)', value: 'In 0.16 ± 0.03 mm · Ex 0.27 ± 0.03 mm' },
    ],
  },
  {
    title: 'Electrical & Fuses (Manual pp. 22, 44, 60, 64)',
    rows: [
      { label: 'Battery', value: '12V 8Ah MF (charge <12.6V; 14.5±0.3V ≤1A)' },
      { label: 'Fuses F1–F3', value: 'F1 30A Main · F2 15A IGN · F3 15A ABS9' },
      { label: 'Fuses F4–F6', value: 'F4 25A ABS18 · F5 10A Fan · F6 15A Relay' },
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
      { label: 'L × W × H / Wheelbase', value: '2225 × 845 × 1105 mm / 1480 mm' },
      { label: 'Seat / Clearance', value: '710 mm / 160 mm' },
      { label: 'Weights', value: '178 kg curb · 180 kg max load · 328 kg GVW' },
    ],
  },
];
