import { z } from 'zod';

const circleFenceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  fenceType: z.literal('circle'),
  centerLat: z.number().min(-90).max(90),
  centerLon: z.number().min(-180).max(180),
  radiusM: z.number().min(10).max(500000),
  alertOnEnter: z.boolean().default(true),
  alertOnExit: z.boolean().default(true),
  active: z.boolean().default(true),
});

const polygonFenceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  fenceType: z.literal('polygon'),
  polygonCoords: z.array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])).min(3),
  alertOnEnter: z.boolean().default(true),
  alertOnExit: z.boolean().default(true),
  active: z.boolean().default(true),
});

export const createGeofenceSchema = z.discriminatedUnion('fenceType', [circleFenceSchema, polygonFenceSchema]);
export type CreateGeofenceInput = z.infer<typeof createGeofenceSchema>;

export const updateGeofenceSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  centerLat: z.number().min(-90).max(90).optional(),
  centerLon: z.number().min(-180).max(180).optional(),
  radiusM: z.number().min(10).max(500000).optional(),
  polygonCoords: z
    .array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]))
    .min(3)
    .optional(),
  alertOnEnter: z.boolean().optional(),
  alertOnExit: z.boolean().optional(),
  active: z.boolean().optional(),
});
export type UpdateGeofenceInput = z.infer<typeof updateGeofenceSchema>;
