/**
 * Eroare „așteptată” (date invalide, clasă plină etc.), cu cod de stare HTTP.
 * Exemplu: throw new AppError(409, 'Clasa este plină.');
 */
export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}
