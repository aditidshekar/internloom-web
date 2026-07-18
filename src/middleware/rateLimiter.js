/**
 * In-memory rate limiter middleware.
 * 100 requests per 15 minutes per IP.
 * Uses a sliding window approach: window resets after WINDOW_MS from first request.
 * Returns 429 with Retry-After header when limit exceeded.
 */

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 100;

// Map<ip, { count: number, windowStart: number }>
const store = new Map();

// Clean up stale entries every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of store.entries()) {
    if (now - record.windowStart >= WINDOW_MS) {
      store.delete(ip);
    }
  }
}, 5 * 60 * 1000);

function rateLimiter(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();

  let record = store.get(ip);

  if (!record || now - record.windowStart >= WINDOW_MS) {
    // New window
    record = { count: 1, windowStart: now };
    store.set(ip, record);
    return next();
  }

  record.count += 1;

  if (record.count > MAX_REQUESTS) {
    const retryAfterMs = WINDOW_MS - (now - record.windowStart);
    const retryAfterSec = Math.ceil(retryAfterMs / 1000);
    res.set('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      success: false,
      data: null,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Too many requests. Please retry after ${retryAfterSec} seconds.`,
      },
    });
  }

  store.set(ip, record);
  next();
}

module.exports = rateLimiter;
