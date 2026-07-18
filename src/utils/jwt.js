const jwt = require('jsonwebtoken');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRY = process.env.JWT_ACCESS_EXPIRY || '1h';
const REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '7d';

/**
 * Payload shape for both token types: { sub: actorId, actorType: 'STUDENT'|'COMPANY', emailVerified? }
 * Keeping actorType in the payload is what lets middleware/auth.js and requireRole()
 * enforce the three-actor model on every request without an extra DB lookup.
 */
function signAccessToken(payload) {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRY });
}

function signRefreshToken(payload) {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
}

function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}

// Converts "7d" / "1h" style strings into a Date for storing refresh token expiry in the DB.
function expiryStringToDate(expiryStr) {
  const match = /^(\d+)([smhd])$/.exec(expiryStr);
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // fallback: 7 days
  const [, amount, unit] = match;
  const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return new Date(Date.now() + Number(amount) * multipliers[unit]);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  expiryStringToDate,
  REFRESH_EXPIRY,
};
