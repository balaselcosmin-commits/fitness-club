import { z } from 'zod';
import { ROLES } from '../config/constants.js';

const role = z.enum(ROLES, 'Rolul trebuie să fie member, trainer sau admin.');

export const listUsersQuery = z.object({
  role: role.optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateUserSchema = z
  .object({ role: role.optional(), active: z.boolean('Valoarea trebuie să fie true sau false.').optional() })
  .refine((body) => body.role !== undefined || body.active !== undefined, 'Trimiteți cel puțin role sau active.');
