import { rateLimit } from 'express-rate-limit';

/** Limită generală: 300 de cereri în 15 minute pentru fiecare adresă IP. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Prea multe cereri. Încercați din nou peste câteva minute.' },
});
