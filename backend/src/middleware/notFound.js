import { AppError } from '../utils/AppError.js';

/** Ajung aici cererile care nu s-au potrivit cu nicio rută. */
export function notFound(req, res, next) {
  next(new AppError(404, `Ruta ${req.method} ${req.path} nu există.`));
}
