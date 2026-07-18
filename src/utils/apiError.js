/**
 * Thrown from services/controllers whenever we want a specific, structured
 * error response instead of a generic 500. The global error handler middleware
 * catches these and maps them straight onto the response envelope.
 */
class ApiError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(code, message, details) {
    return new ApiError(400, code, message, details);
  }
  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, 'UNAUTHORIZED', message);
  }
  static forbidden(message = 'You do not have access to this resource') {
    return new ApiError(403, 'FORBIDDEN', message);
  }
  static notFound(message = 'Resource not found') {
    return new ApiError(404, 'NOT_FOUND', message);
  }
  static conflict(code, message, details) {
    return new ApiError(409, code, message, details);
  }
}

module.exports = ApiError;
