import { z } from 'zod';

export const idParams = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/i, 'Identificator invalid.'),
});
