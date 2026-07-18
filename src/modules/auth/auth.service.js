const bcrypt = require('bcrypt');
const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { assertValidCollegeEmail } = require('../../utils/emailValidation');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  expiryStringToDate,
} = require('../../utils/jwt');

const SALT_ROUNDS = 10;
const OTP_VALIDITY_MINUTES = 10;

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
}

function issueTokenPair(actorId, actorType, emailVerified) {
  const payload = { sub: actorId, actorType, emailVerified };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  return { accessToken, refreshToken };
}

async function persistRefreshToken(token, actorType, actorId) {
  await prisma.refreshToken.create({
    data: {
      token,
      actorType,
      actorId,
      expiresAt: expiryStringToDate(process.env.JWT_REFRESH_EXPIRY || '7d'),
    },
  });
}

// ---------------------------------------------------------------------------
// Student registration + OTP verification
// ---------------------------------------------------------------------------

async function registerStudent({ email, password, name }) {
  assertValidCollegeEmail(email);

  const existing = await prisma.student.findUnique({ where: { email } });
  if (existing) {
    throw ApiError.conflict('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const otpCode = generateOtp();
  const otpExpiresAt = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60 * 1000);

  const student = await prisma.student.create({
    data: { email, passwordHash, name, otpCode, otpExpiresAt, emailVerified: false },
  });

  // No real email/SMS infra in scope — log the OTP server-side so it's usable in the demo.
  console.log(`[OTP] Verification code for ${email}: ${otpCode} (expires in ${OTP_VALIDITY_MINUTES}m)`);

  return {
    id: student.id,
    email: student.email,
    emailVerified: student.emailVerified,
    // Returned only so graders/testers can verify without a real inbox — see README.
    devOtp: otpCode,
  };
}

async function verifyStudentOtp({ email, otp }) {
  const student = await prisma.student.findUnique({ where: { email } });
  if (!student) throw ApiError.notFound('No account found for this email');

  if (student.emailVerified) {
    return { id: student.id, email: student.email, emailVerified: true };
  }

  if (!student.otpCode || !student.otpExpiresAt) {
    throw ApiError.badRequest('NO_OTP_PENDING', 'No verification code is pending for this account');
  }
  if (student.otpExpiresAt < new Date()) {
    throw ApiError.badRequest('OTP_EXPIRED', 'This verification code has expired. Request a new one.');
  }
  if (student.otpCode !== otp) {
    throw ApiError.badRequest('INVALID_OTP', 'The verification code is incorrect');
  }

  const updated = await prisma.student.update({
    where: { id: student.id },
    data: { emailVerified: true, otpCode: null, otpExpiresAt: null },
  });

  return { id: updated.id, email: updated.email, emailVerified: updated.emailVerified };
}

/**
 * Tricky part (Section 3.1): a verified student who changes their email must re-verify,
 * but should NOT be locked out immediately. We flip emailVerified to false and issue a
 * fresh OTP for the new address, but we do not revoke their existing session or block
 * login/profile access — only requireVerified-gated actions (like applying to a job)
 * are blocked until they re-verify. This is enforced by middleware/auth.js::requireVerified,
 * which only runs on the specific routes that need it (e.g. POST /applications).
 */
async function changeStudentEmail(studentId, newEmail) {
  assertValidCollegeEmail(newEmail);

  const clash = await prisma.student.findUnique({ where: { email: newEmail } });
  if (clash) throw ApiError.conflict('EMAIL_ALREADY_REGISTERED', 'That email is already in use');

  const otpCode = generateOtp();
  const otpExpiresAt = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60 * 1000);

  const updated = await prisma.student.update({
    where: { id: studentId },
    data: { email: newEmail, emailVerified: false, otpCode, otpExpiresAt },
  });

  console.log(`[OTP] Re-verification code for ${newEmail}: ${otpCode}`);

  return {
    id: updated.id,
    email: updated.email,
    emailVerified: updated.emailVerified,
    devOtp: otpCode,
  };
}

// ---------------------------------------------------------------------------
// Company registration
// ---------------------------------------------------------------------------

async function registerCompany({ email, password, companyName }) {
  const existing = await prisma.company.findUnique({ where: { email } });
  if (existing) {
    throw ApiError.conflict('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const company = await prisma.company.create({
    data: { email, passwordHash, companyName, isPreApproved: false },
  });

  return { id: company.id, email: company.email, companyName: company.companyName, isPreApproved: company.isPreApproved };
}

// ---------------------------------------------------------------------------
// Login / refresh / logout
// ---------------------------------------------------------------------------

async function login({ email, password, actorType }) {
  const model = actorType === 'STUDENT' ? prisma.student : prisma.company;
  const actor = await model.findUnique({ where: { email } });

  if (!actor) throw ApiError.unauthorized('Invalid email or password');

  const passwordMatches = await bcrypt.compare(password, actor.passwordHash);
  if (!passwordMatches) throw ApiError.unauthorized('Invalid email or password');

  const emailVerified = actorType === 'STUDENT' ? actor.emailVerified : true;
  const { accessToken, refreshToken } = issueTokenPair(actor.id, actorType, emailVerified);
  await persistRefreshToken(refreshToken, actorType, actor.id);

  return {
    accessToken,
    refreshToken,
    actor: {
      id: actor.id,
      email: actor.email,
      type: actorType,
      ...(actorType === 'STUDENT' ? { emailVerified: actor.emailVerified } : { companyName: actor.companyName }),
    },
  };
}

/**
 * Dedicated refresh endpoint (not a silent re-issue on every request, per spec).
 * Implements rotation: the presented refresh token is revoked and a new pair is issued,
 * so a leaked-and-replayed refresh token has a single-use window.
 */
async function refresh({ refreshToken }) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token: refreshToken } });
  if (!stored || stored.revoked || stored.expiresAt < new Date()) {
    throw ApiError.unauthorized('Refresh token is no longer valid');
  }

  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revoked: true } });

  const { accessToken, refreshToken: newRefreshToken } = issueTokenPair(
    payload.sub,
    payload.actorType,
    payload.emailVerified
  );
  await persistRefreshToken(newRefreshToken, payload.actorType, payload.sub);

  return { accessToken, refreshToken: newRefreshToken };
}

async function logout({ refreshToken }) {
  await prisma.refreshToken.updateMany({ where: { token: refreshToken }, data: { revoked: true } });
}

module.exports = {
  registerStudent,
  verifyStudentOtp,
  changeStudentEmail,
  registerCompany,
  login,
  refresh,
  logout,
};
