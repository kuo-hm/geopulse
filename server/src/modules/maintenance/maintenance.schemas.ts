import { z } from 'zod';

export const maintenanceCategoryEnum = z.enum([
  'engine',
  'drivetrain',
  'brakes',
  'fluids',
  'chassis',
  'electrical',
  'other',
]);

export const seedMaintenancePresetSchema = z.object({
  profile: z.enum(['voge_cu525', 'voge_cu525_belt', 'voge_cu525_chain']).default('voge_cu525_belt'),
});
export type SeedMaintenancePresetInput = z.infer<typeof seedMaintenancePresetSchema>;

export const createMaintenanceItemSchema = z.object({
  key: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(120),
  category: maintenanceCategoryEnum.default('other'),
  intervalKm: z.number().positive().max(250_000).nullable().optional(),
  intervalMonths: z.number().int().min(1).max(120).nullable().optional(),
  warnBeforeKm: z.number().min(0).max(50_000).default(500),
  warnBeforeDays: z.number().int().min(0).max(365).default(14),
  lastServiceKm: z.number().min(0).max(1_000_000).nullable().optional(),
  lastServiceAt: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  enabled: z.boolean().default(true),
});
export type CreateMaintenanceItemInput = z.infer<typeof createMaintenanceItemSchema>;

export const updateMaintenanceItemSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: maintenanceCategoryEnum.optional(),
  intervalKm: z.number().positive().max(250_000).nullable().optional(),
  intervalMonths: z.number().int().min(1).max(120).nullable().optional(),
  warnBeforeKm: z.number().min(0).max(50_000).optional(),
  warnBeforeDays: z.number().int().min(0).max(365).optional(),
  lastServiceKm: z.number().min(0).max(1_000_000).nullable().optional(),
  lastServiceAt: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  enabled: z.boolean().optional(),
});
export type UpdateMaintenanceItemInput = z.infer<typeof updateMaintenanceItemSchema>;

export const logMaintenanceServiceSchema = z.object({
  serviceKm: z.number().min(0).max(1_000_000),
  serviceAt: z.string().datetime().optional(),
  cost: z.number().min(0).max(1_000_000).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});
export type LogMaintenanceServiceInput = z.infer<typeof logMaintenanceServiceSchema>;
