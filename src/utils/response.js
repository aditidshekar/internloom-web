/**
 * Every endpoint in this API responds with the same envelope shape:
 *   success -> { success: true, data: <payload>, error: null, meta?: {...} }
 *   failure -> { success: false, data: null, error: { code, message, details? } }
 *
 * `meta` is used for pagination (page, limit, total, totalPages).
 */

function success(res, { data = null, meta = undefined, statusCode = 200 } = {}) {
  const body = { success: true, data, error: null };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

function failure(res, { statusCode = 400, code = 'BAD_REQUEST', message = 'Something went wrong', details = undefined } = {}) {
  const body = { success: false, data: null, error: { code, message } };
  if (details) body.error.details = details;
  return res.status(statusCode).json(body);
}

module.exports = { success, failure };
