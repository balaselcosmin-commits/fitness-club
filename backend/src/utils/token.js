import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const ALGORITHM = 'HS256';
const CHECKIN = 'checkin';

/** Token-ul conține doar id-ul. Rolul se citește din bază la fiecare cerere, ca să fie mereu actual. */
export function signToken(userId) {
  return jwt.sign({}, env.jwtSecret, { subject: String(userId), expiresIn: '1d', algorithm: ALGORITHM });
}

/** Codul din QR deschide doar ușa clubului: este marcat separat și expiră repede, ca o poză veche să nu fie utilă. */
export function signCheckinToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: String(userId), audience: CHECKIN, expiresIn: '5m', algorithm: ALGORITHM,
  });
}

/** Întoarce id-ul membrului din codul QR sau aruncă 400. */
export function verifyCheckinToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM], audience: CHECKIN }).sub;
  } catch {
    throw new AppError(400, 'Codul QR nu este valid sau a expirat. Cereți membrului să redeschidă codul.');
  }
}

/** Întoarce id-ul utilizatorului sau aruncă 401. */
export function verifyToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    // Cine fotografiază codul QR nu trebuie să poată intra cu el în contul membrului.
    if (payload.aud) throw new Error('Token emis pentru alt scop.');
    return payload.sub;
  } catch (error) {
    throw new AppError(
      401,
      error.name === 'TokenExpiredError' ? 'Sesiunea a expirat. Autentificați-vă din nou.' : 'Token invalid.',
    );
  }
}
