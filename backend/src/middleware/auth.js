import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/token.js';

/** Cere antetul „Authorization: Bearer <token>” și pune utilizatorul în req.user. */
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme.toLowerCase() !== 'bearer' || !token) throw new AppError(401, 'Trebuie să vă autentificați.');

  // Citim utilizatorul din bază: un cont dezactivat sau un rol schimbat are efect imediat.
  const user = await User.findById(verifyToken(token));
  if (!user || !user.active) throw new AppError(401, 'Contul nu există sau a fost dezactivat.');

  req.user = user;
  next();
}

/** Se folosește după requireAuth. 401 = nu știm cine ești; 403 = știm, dar nu ai voie. */
export function requireRole(...roles) {
  return (req, res, next) => {
    next(roles.includes(req.user.role) ? undefined : new AppError(403, 'Nu aveți dreptul să faceți această acțiune.'));
  };
}
