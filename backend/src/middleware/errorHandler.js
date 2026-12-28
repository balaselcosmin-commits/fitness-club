import { AppError } from '../utils/AppError.js';

/** Traduce erorile cunoscute (Express, Mongoose, MongoDB) în AppError. */
export function normalizeError(err) {
  if (err instanceof AppError) return err;

  // Erori ale express.json()
  if (err.type === 'entity.parse.failed') return new AppError(400, 'Corpul cererii nu este JSON valid.');
  if (err.type === 'entity.too.large') return new AppError(413, 'Corpul cererii este prea mare.');

  // Alte cereri greșite respinse de Express, de exemplu o adresă codificată greșit: vina este a clientului, nu 500.
  if (err.status >= 400 && err.status < 500) return new AppError(err.status, 'Cererea nu este validă.');

  // Erori Mongoose
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors ?? {}).map((e) => ({ field: e.path, message: e.message }));
    return new AppError(400, 'Date invalide.', details);
  }
  if (err.name === 'CastError') return new AppError(400, `Valoare invalidă pentru câmpul ${err.path}.`);

  // Cheie duplicată într-un index unic MongoDB
  if (err.code === 11000) return new AppError(409, 'Există deja o înregistrare cu aceste date.');

  return new AppError(500, 'A apărut o eroare neprevăzută pe server.');
}

/**
 * Middleware-ul central de erori. Express îl recunoaște după cei 4 parametri,
 * de aceea `next` trebuie să rămână în listă chiar dacă nu îl folosim.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const error = normalizeError(err);

  // Detaliile erorilor neprevăzute rămân în consola serverului, nu ajung la client.
  if (error.status === 500) console.error(err);

  const body = { success: false, message: error.message };
  if (error.details) body.details = error.details;
  if (error.code) body.code = error.code;
  res.status(error.status).json(body);
}
