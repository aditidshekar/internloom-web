const ApiError = require('./apiError');

const BLOCKED_PERSONAL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'protonmail.com',
]);

/**
 * Accepts college emails ending in .edu or .ac.in, or any domain explicitly listed in
 * ALLOWED_COLLEGE_DOMAINS (.env). Rejects known personal email providers outright with
 * a clear, specific error message rather than a generic validation failure.
 */
function assertValidCollegeEmail(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) throw ApiError.badRequest('INVALID_EMAIL', 'Email address is malformed');

  if (BLOCKED_PERSONAL_DOMAINS.has(domain)) {
    throw ApiError.badRequest(
      'PERSONAL_EMAIL_NOT_ALLOWED',
      `${domain} is a personal email provider. Please register with your college email (.edu or .ac.in).`
    );
  }

  const extraAllowed = (process.env.ALLOWED_COLLEGE_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

  const isEduOrAcIn = domain.endsWith('.edu') || domain.endsWith('.ac.in');
  const isExplicitlyAllowed = extraAllowed.includes(domain);

  if (!isEduOrAcIn && !isExplicitlyAllowed) {
    throw ApiError.badRequest(
      'INVALID_COLLEGE_DOMAIN',
      `${domain} is not a recognized college domain. Use an email ending in .edu or .ac.in.`
    );
  }
}

module.exports = { assertValidCollegeEmail };
