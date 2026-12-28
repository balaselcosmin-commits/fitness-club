import { z } from 'zod';

export const checkoutSchema = z.object({
  plan: z.enum(['monthly', 'entries12', 'student'], 'Tip de abonament necunoscut.'),
});

export const confirmSchema = z.object({
  sessionId: z.string('Plata lipsește.').regex(/^cs_\w{1,200}$/, 'Identificatorul plății nu este valid.'),
});
