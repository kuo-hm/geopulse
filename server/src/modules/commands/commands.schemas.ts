import { z } from 'zod';

export const commandTypeEnum = z.enum([
  'reset_factory',
  'locate',
  'set_interval',
  'set_multi_tracking',
  'clear_alarm',
  'set_move',
  'set_geofence',
  'set_overspeed',
  'set_timezone',
  'cut_oil',
  'resume_oil',
  'arm',
  'disarm',
  'switch_sms_mode',
  'set_angle_upload',
  'query_status',
  'reboot',
  'set_sleep',
  'set_distance_tracking',
  'voice_monitor',
  'low_battery_alarm',
  'set_shock_sensitivity',
  'cancel_tracking',
  'set_low_voltage_alarm',
]);

export const sendCommandSchema = z.object({
  commandType: commandTypeEnum,
  params: z
    .object({
      interval: z.string().optional(),
      seconds: z.number().int().min(5).max(86400).optional(),
      count: z.union([z.string(), z.number().int().min(1).max(999)]).optional(),
      speedKmh: z.number().int().min(10).max(300).optional(),
      radiusM: z.number().int().min(50).max(10000).optional(),
      lat1: z.string().optional(),
      lon1: z.string().optional(),
      lat2: z.string().optional(),
      lon2: z.string().optional(),
      offset: z.union([z.string(), z.number().int().min(-12).max(14)]).optional(),
      degrees: z.union([z.string(), z.number().int().min(1).max(180)]).optional(),
      mode: z.enum(['off', 'time', 'shock', 'acc', '0', '1', '2', '3']).optional(),
      distanceM: z.union([z.string(), z.number().int().min(1).max(9999)]).optional(),
      level: z.union([z.string(), z.number().int().min(1).max(3)]).optional(),
      voltage: z.union([z.string(), z.number().min(0).max(48)]).optional(),
    })
    .optional(),
});
export type SendCommandInput = z.infer<typeof sendCommandSchema>;

export const presetKeyEnum = z.enum(['max_tracking', 'balanced', 'battery_friendly']);
export const applyPresetSchema = z.object({
  preset: presetKeyEnum,
});
export type ApplyPresetInput = z.infer<typeof applyPresetSchema>;
