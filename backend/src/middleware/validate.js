import { AppError } from '../utils/AppError.js';

/**
 * Validează params, query și body cu scheme Zod. Exemplu: validate({ body: loginSchema }).
 * Rutele citesc doar `req.valid`, unde ajung numai câmpurile din schemă, deja curățate.
 */
export function validate(schemas) {
  return (req, res, next) => {
    const details = [];
    req.valid = {};

    for (const [source, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) req.valid[source] = result.data;
      else {
        for (const issue of result.error.issues) {
          details.push({ field: issue.path.join('.') || source, message: issue.message });
        }
      }
    }

    next(details.length > 0 ? new AppError(400, 'Date invalide.', details) : undefined);
  };
}
