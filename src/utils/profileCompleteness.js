/**
 * Profile Completeness Calculator
 * Computes a 0–100 score based on how many optional fields are filled.
 * Never stored in DB — computed per-request.
 */

const WEIGHTS = {
  name: 10,
  college: 10,
  branch: 10,
  graduationYear: 10,
  cgpa: 10,
  skills: 15,  // has at least 1 skill
  githubUrl: 10,
  linkedinUrl: 10,
  bio: 10,
  resumeUrl: 5,
};

/**
 * @param {object} student - Prisma Student with `skills` array of StudentSkill+Skill
 * @returns {number} 0–100
 */
function calculateProfileCompleteness(student) {
  let score = 0;
  if (student.name)           score += WEIGHTS.name;
  if (student.college)        score += WEIGHTS.college;
  if (student.branch)         score += WEIGHTS.branch;
  if (student.graduationYear) score += WEIGHTS.graduationYear;
  if (student.cgpa != null)   score += WEIGHTS.cgpa;
  if (student.skills && student.skills.length > 0) score += WEIGHTS.skills;
  if (student.githubUrl)      score += WEIGHTS.githubUrl;
  if (student.linkedinUrl)    score += WEIGHTS.linkedinUrl;
  if (student.bio)            score += WEIGHTS.bio;
  if (student.resumeUrl)      score += WEIGHTS.resumeUrl;
  return score;
}

module.exports = { calculateProfileCompleteness };
