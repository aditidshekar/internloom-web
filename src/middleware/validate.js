/**
 * validate(schema) checks req.body against a zod schema BEFORE the controller runs.
 * On failure it throws a 422 with field-level details — this is what keeps every
 * endpoint from crashing on bad input (a hard-constraint / instant-DQ item).
 *
 * Usage: router.post('/route', validate(someZodSchema), controller.handler)
 */
const ApiError = require('../utils/apiError');

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      throw ApiError.badRequest('VALIDATION_ERROR', 'Request body failed validation', details);
    }
    req.body = result.data; // use the parsed/coerced version
    next();
  };
}

module.exports = validate;
