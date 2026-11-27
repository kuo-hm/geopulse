import { z } from 'zod';

export const commandTypeEnum = z.enum([
  'cut_oil',
  'resume_oil',
  'arm',
  'disarm',
  'locate',
  'clear_alarm',
  'set_interval',
  'set_overspeed',
  'set_move',
  'set_sleep',
]);

export const sendCommandSchema = z.object({
  commandType: commandTypeEnum,
  params: z
    .object({
      interval: z.string().optional(),
      seconds: z.number().int().min(5).max(86400).optional(),
      speedKmh: z.number().int().min(10).max(300).optional(),
      radiusM: z.number().int().min(50).max(10000).optional(),
      mode: z.enum(['off', 'time', 'shock', 'acc']).optional(),
    })
    .optional(),
});
export type SendCommandInput = z.infer<typeof sendCommandSchema>;
