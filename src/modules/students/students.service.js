const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { calculateProfileCompleteness } = require('../../utils/profileCompleteness');
const { logAudit } = require('../../utils/auditLogger');

/**
 * Fetch student profile with skills and computed completeness.
 */
async function getProfile(studentId) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      skills: { include: { skill: true } },
    },
  });
  if (!student) throw ApiError.notFound('Student not found');

  const profileCompleteness = calculateProfileCompleteness(student);
  const { passwordHash, otpCode, otpExpiresAt, ...safe } = student;
  return {
    ...safe,
    skills: student.skills.map((ss) => ss.skill.name),
    profileCompleteness,
  };
}

/**
 * Update student profile fields + replace skill list atomically.
 */
async function updateProfile(studentId, data) {
  const { skills, ...profileFields } = data;

  const before = await prisma.student.findUnique({ where: { id: studentId } });

  const updatedStudent = await prisma.$transaction(async (tx) => {
    // Update scalar fields
    const student = await tx.student.update({
      where: { id: studentId },
      data: profileFields,
      include: { skills: { include: { skill: true } } },
    });

    if (skills !== undefined) {
      // Upsert each skill name → get/create Skill record
      const skillRecords = await Promise.all(
        skills.map((name) =>
          tx.skill.upsert({
            where: { name: name.toLowerCase().trim() },
            create: { name: name.toLowerCase().trim() },
            update: {},
          })
        )
      );
      // Delete all existing student skills, then recreate
      await tx.studentSkill.deleteMany({ where: { studentId } });
      await tx.studentSkill.createMany({
        data: skillRecords.map((s) => ({ studentId, skillId: s.id })),
        skipDuplicates: true,
      });

      // Re-fetch with updated skills
      return tx.student.findUnique({
        where: { id: studentId },
        include: { skills: { include: { skill: true } } },
      });
    }

    return student;
  });

  logAudit({
    actorType: 'STUDENT',
    actorId: studentId,
    action: 'UPDATE',
    resource: `Student:${studentId}`,
    beforeState: before,
    afterState: updatedStudent,
  });

  const profileCompleteness = calculateProfileCompleteness(updatedStudent);
  const { passwordHash, otpCode, otpExpiresAt, ...safe } = updatedStudent;
  return {
    ...safe,
    skills: updatedStudent.skills.map((ss) => ss.skill.name),
    profileCompleteness,
  };
}

/**
 * Delete student account — blocked if active applications exist.
 */
async function deleteProfile(studentId) {
  const activeStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED'];
  const activeApp = await prisma.application.findFirst({
    where: { studentId, status: { in: activeStatuses } },
  });
  if (activeApp) {
    throw ApiError.badRequest(
      'Cannot delete account with active applications. Withdraw all pending applications first.'
    );
  }

  await prisma.student.delete({ where: { id: studentId } });

  logAudit({
    actorType: 'STUDENT',
    actorId: studentId,
    action: 'DELETE',
    resource: `Student:${studentId}`,
  });
}

module.exports = { getProfile, updateProfile, deleteProfile };
