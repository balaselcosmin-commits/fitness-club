/**
 * Eroare „așteptată” (date invalide, clasă plină etc.), cu cod de stare HTTP.
 * Exemplu: throw new AppError(409, 'Clasa este plină.');
 */
export class AppError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
    this.code = code; // text fix pentru frontend, ex. 'CLASS_FULL'; mesajul se poate schimba, codul nu
  }
}
