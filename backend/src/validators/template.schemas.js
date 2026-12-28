import { z } from 'zod';
import { createClassSchema } from './class.schemas.js';
import { idParams } from './common.js';

// Un șablon are aceleași câmpuri ca o clasă, dar ziua săptămânii și ora în loc de o dată concretă.
export const createTemplateSchema = createClassSchema.omit({ startsAt: true }).extend({
  trainer: idParams.shape.id,
  weekday: z.int('Ziua trebuie să fie un număr întreg.').min(1, 'Ziua este între 1 (luni) și 7 (duminică).').max(7, 'Ziua este între 1 (luni) și 7 (duminică).'),
  startTime: z.string('Ora este obligatorie.').regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ora trebuie să aibă forma HH:mm.'),
});

export const updateTemplateSchema = createTemplateSchema
  .partial()
  .extend({ active: z.boolean('Valoarea trebuie să fie true sau false.').optional() })
  .refine((body) => Object.keys(body).length > 0, 'Trimiteți cel puțin un câmp de modificat.');
