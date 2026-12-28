import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const ALGORITHM = 'HS256';

/** Token-ul conține doar id-ul. Rolul se citește din bază la fiecare cerere, ca să fie mereu actual. */
export function signToken(userId) {
  return jwt.sign({}, env.jwtSecret, { subject: String(userId), expiresIn: '1d', algorithm: ALGORITHM });
}

/** Întoarce id-ul utilizatorului sau aruncă 401. */
export function verifyToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] }).sub;
  } catch (error) {
    throw new AppError(
      401,
      error.name === 'TokenExpiredError' ? 'Sesiunea a expirat. Autentificați-vă din nou.' : 'Token invalid.',
    );
  }
}
