const HttpError = require('../utils/HttpError');

/**
 * Validates req[source] with a zod schema and replaces it with the parsed (coerced) value.
 * Express 5 makes req.query a getter, so parsed queries are exposed on req.validatedQuery.
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return next(HttpError.badRequest(details[0]?.message || 'Requête invalide.', { code: 'VALIDATION_ERROR', details }));
    }
    if (source === 'query') req.validatedQuery = result.data;
    else req[source] = result.data;
    return next();
  };
}

module.exports = validate;
