/**
 * Wraps an async Express handler so any rejected promise / thrown error
 * is forwarded to next() instead of crashing the process or hanging the request.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
