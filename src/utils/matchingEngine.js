const { calculateProfileCompleteness } = require('./profileCompleteness');

/**
 * Matching Engine — Calculates a 0–100 match score between a Student and a Listing.
 *
 * Weights (documented):
 *   Required skill overlap   : 40 pts  (proportional to # required skills matched)
 *   Preferred skill overlap  : 15 pts  (proportional to # preferred skills matched)
 *   Branch match             : 10 pts
 *   Graduation year proximity: 10 pts  (exact match = 10, ±1 year = 5)
 *   Profile completeness     : 15 pts  (completeness% scaled to 15)
 *   Listing recency (≤7 days): 10 pts
 */

const WEIGHTS = {
  requiredSkills: 40,
  preferredSkills: 15,
  branchMatch: 10,
  graduationYear: 10,
  profileCompleteness: 15,
  recency: 10,
};

/**
 * @param {object} student   - Prisma Student with `skills: [{ skill: { name } }]`
 * @param {object} listing   - Prisma Listing with `requiredSkills: [{ requirement, skill: { name } }]`
 * @returns {number} 0–100 (integer)
 */
function calculateMatchScore(student, listing) {
  let score = 0;

  // --- Skill sets ---
  const studentSkillNames = new Set(
    (student.skills || []).map((ss) => ss.skill.name.toLowerCase())
  );

  const requiredSkills = (listing.requiredSkills || []).filter(
    (ls) => ls.requirement === 'REQUIRED'
  );
  const preferredSkills = (listing.requiredSkills || []).filter(
    (ls) => ls.requirement === 'PREFERRED'
  );

  // Required skill overlap (proportional)
  if (requiredSkills.length > 0) {
    const matched = requiredSkills.filter((ls) =>
      studentSkillNames.has(ls.skill.name.toLowerCase())
    ).length;
    score += Math.round((matched / requiredSkills.length) * WEIGHTS.requiredSkills);
  } else {
    // No required skills means full score for this factor
    score += WEIGHTS.requiredSkills;
  }

  // Preferred skill overlap (proportional)
  if (preferredSkills.length > 0) {
    const matched = preferredSkills.filter((ls) =>
      studentSkillNames.has(ls.skill.name.toLowerCase())
    ).length;
    score += Math.round((matched / preferredSkills.length) * WEIGHTS.preferredSkills);
  } else {
    score += WEIGHTS.preferredSkills;
  }

  // Branch match — listing doesn't store branch, so skip if unavailable
  // (The schema doesn't have a branch field on Listing — this is future-proofed)
  // score += 0;  // placeholder — full points if listing has no branch filter
  score += WEIGHTS.branchMatch; // award full points (no branch constraint on listings)

  // Graduation year proximity
  if (student.graduationYear && listing.graduationYear) {
    const diff = Math.abs(student.graduationYear - listing.graduationYear);
    if (diff === 0)      score += WEIGHTS.graduationYear;
    else if (diff === 1) score += Math.round(WEIGHTS.graduationYear * 0.5);
    // >1 year away: 0 pts
  } else {
    // No constraint — neutral, give partial credit
    score += Math.round(WEIGHTS.graduationYear * 0.5);
  }

  // Profile completeness (scaled to 15)
  const completeness = calculateProfileCompleteness(student); // 0–100
  score += Math.round((completeness / 100) * WEIGHTS.profileCompleteness);

  // Listing recency (≤7 days old)
  const ageMs = Date.now() - new Date(listing.createdAt).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  if (ageDays <= 7) score += WEIGHTS.recency;

  return Math.min(100, Math.max(0, score));
}

module.exports = { calculateMatchScore, WEIGHTS };
