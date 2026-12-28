import { DateTime } from 'luxon';
import { z } from 'zod';
import { TIME_ZONE } from '../config/constants.js';

const today = () => DateTime.now().setZone(TIME_ZONE).toISODate();

export const progressSchema = z
  .object({
    date: z.iso
      .date('Data nu este validă.')
      .refine((date) => date >= '2000-01-01', 'Data este prea veche.')
      .refine((date) => date <= today(), 'Data nu poate fi în viitor.'),
    weightKg: z
      .number('Greutatea trebuie să fie un număr.')
      .min(25, 'Greutate: minimum 25 kg.')
      .max(350, 'Greutate: maximum 350 kg.')
      .transform((kg) => Math.round(kg * 10) / 10)
      .optional(),
    workoutMinutes: z
      .int('Durata trebuie să fie în minute întregi.')
      .min(1, 'Antrenament: minimum 1 minut.')
      .max(600, 'Antrenament: maximum 600 de minute.')
      .optional(),
    note: z.string().trim().max(200, 'Nota poate avea cel mult 200 de caractere.').optional(),
  })
  .refine(
    (entry) => entry.weightKg !== undefined || entry.workoutMinutes !== undefined,
    'Completați greutatea sau durata antrenamentului.',
  );
