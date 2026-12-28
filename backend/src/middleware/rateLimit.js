import { rateLimit } from 'express-rate-limit';

/** Limită generală: 300 de cereri în 15 minute pentru fiecare adresă IP. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  skip: (req) => req.path === '/health', // platforma de găzduire verifică des starea serverului
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Prea multe cereri. Încercați din nou peste câteva minute.' },
});

/** Împotriva ghicirii parolelor: 10 autentificări eșuate în 15 minute pentru fiecare adresă IP. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Prea multe încercări de autentificare. Încercați din nou peste 15 minute.' },
});
