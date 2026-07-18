const ApiError = require('../utils/apiError');
const { failure } = require('../utils/response');

/**
 * Every route handler in this project is wrapped in asyncHandler (see utils/asyncHandler.js),
 * so thrown errors — including Prisma errors, JWT errors, and our own ApiError — always land here.
 * This is what guarantees "no endpoint crashes on bad input" (a hard-constraint / instant-DQ item).
 */
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof ApiError) {
    return failure(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Prisma unique constraint violation
  if (err.code === 'P2002') {
    return failure(res, {
      statusCode: 409,
      code: 'DUPLICATE_RESOURCE',
      message: `A record with this ${(err.meta?.target || []).join(', ')} already exists`,
    });
  }

  // Prisma "record not found" on update/delete
  if (err.code === 'P2025') {
    return failure(res, { statusCode: 404, code: 'NOT_FOUND', message: 'Resource not found' });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return failure(res, { statusCode: 401, code: 'INVALID_TOKEN', message: 'Invalid or expired token' });
  }

  // Zod validation errors (in case one slips through without our validate() wrapper)
  if (err.name === 'ZodError') {
    return failure(res, {
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: err.errors,
    });
  }

  // Unhandled — log full detail server-side, return a safe generic message to the client
  console.error('[UNHANDLED ERROR]', err);
  return failure(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  });
}

function notFoundHandler(req, res) {
  return failure(res, {
    statusCode: 404,
    code: 'ROUTE_NOT_FOUND',
    message: `No route matches ${req.method} ${req.originalUrl}`,
  });
}

module.exports = { errorHandler, notFoundHandler };
