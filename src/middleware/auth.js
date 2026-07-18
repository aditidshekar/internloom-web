const ApiError = require('../utils/apiError');
const { verifyAccessToken } = require('../utils/jwt');

/**
 * Reads "Authorization: Bearer <token>", verifies it, and attaches:
 *   req.actor = { id, type: 'STUDENT' | 'COMPANY', emailVerified }
 * Every protected route depends on this running first — this is what satisfies the
 * "no authentication on protected endpoints" hard constraint.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Missing or malformed Authorization header');
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAccessToken(token); // throws JsonWebTokenError/TokenExpiredError -> caught globally

  req.actor = {
    id: payload.sub,
    type: payload.actorType,
    emailVerified: payload.emailVerified,
  };
  next();
}

/**
 * requireRole('STUDENT') or requireRole('STUDENT', 'COMPANY') — use after requireAuth.
 * This is the enforcement point for the three-actor model: every route declares who may call it.
 */
function requireRole(...allowedTypes) {
  return (req, res, next) => {
    if (!req.actor) throw ApiError.unauthorized();
    if (!allowedTypes.includes(req.actor.type)) {
      throw ApiError.forbidden(`This action requires role: ${allowedTypes.join(' or ')}`);
    }
    next();
  };
}

/** Use on routes that must not be reachable by an unverified student (e.g. POST /apply). */
function requireVerified(req, res, next) {
  if (req.actor.type === 'STUDENT' && !req.actor.emailVerified) {
    throw ApiError.forbidden('Please verify your email before performing this action');
  }
  next();
}

module.exports = { requireAuth, requireRole, requireVerified };
