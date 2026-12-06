import { z } from 'zod';

export const createDeviceSchema = z.object({
  imei: z.string().regex(/^\d{10,20}$/, 'IMEI must be 10-20 digits'),
  name: z.string().trim().min(1).max(100),
  plateNumber: z.string().trim().max(30).optional(),
  vehicleType: z.enum(['car', 'motorcycle', 'truck', 'van', 'asset']).default('car'),
  simNumber: z.string().trim().max(30).optional(),
  fuelLPer100Km: z.number().positive().max(100).default(4.2),
  fuelPricePerLiter: z.number().positive().max(500).default(1.5),
  fuelTankCapacityL: z.number().positive().max(2000).default(15.0),
  fuelProfile: z.enum(['voge_cu525', 'motorcycle_generic', 'car_generic', 'custom']).default('voge_cu525'),
  riderCargoKg: z.number().int().min(0).max(1000).default(145),
  lowFuelThresholdPct: z.number().int().min(5).max(50).default(20),
});
export type CreateDeviceInput = z.infer<typeof createDeviceSchema>;

export const updateDeviceSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  plateNumber: z.string().trim().max(30).optional(),
  vehicleType: z.enum(['car', 'motorcycle', 'truck', 'van', 'asset']).optional(),
  simNumber: z.string().trim().max(30).optional(),
  authorizedPhones: z.array(z.string().trim().min(3).max(30)).max(5).optional(),
  odometerKm: z.number().min(0).optional(),
  overspeedKmh: z.number().int().min(10).max(300).optional(),
  moveRadiusM: z.number().int().min(50).max(10000).optional(),
  sleepMode: z.enum(['off', 'time', 'shock', 'acc']).optional(),
  shockSensitivity: z.number().int().min(1).max(3).optional(),
  reportIntervalS: z.number().int().min(5).max(86400).optional(),
  fuelLPer100Km: z.number().positive().max(100).optional(),
  fuelPricePerLiter: z.number().positive().max(500).optional(),
  fuelTankCapacityL: z.number().positive().max(2000).optional(),
  fuelProfile: z.enum(['voge_cu525', 'motorcycle_generic', 'car_generic', 'custom']).optional(),
  riderCargoKg: z.number().int().min(0).max(1000).optional(),
  lowFuelThresholdPct: z.number().int().min(5).max(50).optional(),
});
export type UpdateDeviceInput = z.infer<typeof updateDeviceSchema>;

export const logFuelSchema = z.object({
  mode: z.enum(['full_tank', 'add_liters', 'set_level']),
  liters: z.number().min(0).max(2000).optional(),
  percent: z.number().min(0).max(100).optional(),
  pricePerLiter: z.number().positive().max(500).optional(),
  totalCost: z.number().positive().max(100_000).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  locationName: z.string().trim().max(200).optional(),
  note: z.string().trim().max(200).optional(),
  receiptImage: z
    .string()
    .max(1_500_000)
    .refine((v) => v.startsWith('data:image/'), 'Must be a data:image/* base64 URL')
    .optional(),
  recordedAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date string')
    .optional(),
  odometerKm: z.number().min(0).optional(),
});
export type LogFuelInput = z.infer<typeof logFuelSchema>;

export const createShareSchema = z.object({
  email: z.string().trim().email().toLowerCase().optional(),
  role: z.enum(['viewer', 'controller']).default('viewer'),
  publicLink: z.boolean().default(false),
  expiresInHours: z.number().int().min(1).max(8760).default(24),
});
export type CreateShareInput = z.infer<typeof createShareSchema>;
