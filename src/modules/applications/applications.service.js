const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { logAudit } = require('../../utils/auditLogger');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

// Application lifecycle: valid forward transitions only
const VALID_STATUS_TRANSITIONS = {
  SUBMITTED:    ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED:  ['OFFER_EXTENDED', 'REJECTED'],
  REJECTED:     [],
  OFFER_EXTENDED: [],
  WITHDRAWN:    [],
};

/**
 * Create a notification record (used by multiple services).
 */
async function createNotification(tx, recipientType, recipientId, type, message) {
  return tx.notification.create({
    data: { recipientType, recipientId, type, message },
  });
}

/**
 * Student applies for a listing.
 * Atomically: creates application + increments currentApplicants + auto-closes if cap reached.
 */
async function apply(studentId, listingId) {
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) throw ApiError.notFound('Student not found');
  if (!student.emailVerified) throw ApiError.forbidden('Email must be verified before applying');

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { company: { select: { id: true } } },
  });
  if (!listing) throw ApiError.notFound('Listing not found');
  if (listing.status !== 'ACTIVE') throw ApiError.badRequest('This listing is not currently accepting applications');
  if (new Date(listing.applicationDeadline) < new Date()) throw ApiError.badRequest('Application deadline has passed');
  if (listing.currentApplicants >= listing.maxApplicants) throw ApiError.badRequest('This listing has reached its applicant cap');

  // Check for duplicate application (DB unique constraint is the final guard, this is the friendly message)
  const existing = await prisma.application.findUnique({
    where: { studentId_listingId: { studentId, listingId } },
  });
  if (existing) throw ApiError.conflict('You have already applied for this listing');

  const application = await prisma.$transaction(async (tx) => {
    const app = await tx.application.create({
      data: { studentId, listingId, status: 'SUBMITTED' },
    });

    const updatedListing = await tx.listing.update({
      where: { id: listingId },
      data: { currentApplicants: { increment: 1 } },
    });

    // Auto-close if cap reached
    if (updatedListing.currentApplicants >= updatedListing.maxApplicants) {
      await tx.listing.update({
        where: { id: listingId },
        data: { status: 'CLOSED', autoClosedByCap: true },
      });
      // Notify company of auto-close
      await createNotification(tx, 'COMPANY', listing.company.id, 'AUTO_CLOSED',
        `Your listing "${listing.title}" has been automatically closed after reaching the applicant cap.`
      );
    }

    // Notify company of new applicant
    await createNotification(tx, 'COMPANY', listing.company.id, 'NEW_APPLICANT',
      `A new student has applied to your listing "${listing.title}".`
    );

    return app;
  });

  logAudit({ actorType: 'STUDENT', actorId: studentId, action: 'CREATE', resource: `Application:${application.id}`, afterState: application });
  return application;
}

/**
 * Get student's own applications (paginated).
 */
async function getMyApplications(studentId, query = {}) {
  const { page, limit, skip } = parsePagination(query);

  const [applications, total] = await prisma.$transaction([
    prisma.application.findMany({
      where: { studentId },
      include: {
        listing: {
          include: {
            requiredSkills: { include: { skill: true } },
            company: { select: { companyName: true } },
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.application.count({ where: { studentId } }),
  ]);

  return {
    items: applications.map((app) => ({
      ...app,
      listing: {
        ...app.listing,
        requiredSkills:  app.listing.requiredSkills.filter((ls) => ls.requirement === 'REQUIRED').map((ls) => ls.skill.name),
        preferredSkills: app.listing.requiredSkills.filter((ls) => ls.requirement === 'PREFERRED').map((ls) => ls.skill.name),
      },
    })),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Student withdraws a SUBMITTED application.
 */
async function withdraw(studentId, applicationId) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { listing: true },
  });
  if (!application) throw ApiError.notFound('Application not found');
  if (application.studentId !== studentId) throw ApiError.forbidden('You do not own this application');
  if (application.status !== 'SUBMITTED') throw ApiError.badRequest('Only SUBMITTED applications can be withdrawn');

  await prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id: applicationId },
      data: { status: 'WITHDRAWN' },
    });

    const updatedListing = await tx.listing.update({
      where: { id: application.listingId },
      data: { currentApplicants: { decrement: 1 } },
    });

    // Auto-reopen if listing was auto-closed by cap and now below cap
    if (
      application.listing.autoClosedByCap &&
      updatedListing.currentApplicants < updatedListing.maxApplicants
    ) {
      await tx.listing.update({
        where: { id: application.listingId },
        data: { status: 'ACTIVE', autoClosedByCap: false },
      });
    }
  });

  logAudit({ actorType: 'STUDENT', actorId: studentId, action: 'WITHDRAW', resource: `Application:${applicationId}` });
  return { message: 'Application withdrawn successfully' };
}

/**
 * Company updates a single application status.
 */
async function updateStatus(companyId, applicationId, newStatus) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { listing: true },
  });
  if (!application) throw ApiError.notFound('Application not found');
  if (application.listing.companyId !== companyId) throw ApiError.forbidden('You do not own this listing');

  const allowed = VALID_STATUS_TRANSITIONS[application.status] || [];
  if (!allowed.includes(newStatus)) {
    throw ApiError.badRequest(
      `Invalid status transition: ${application.status} → ${newStatus}. Allowed: ${allowed.join(', ') || 'none'}`
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const app = await tx.application.update({
      where: { id: applicationId },
      data: { status: newStatus },
    });
    await createNotification(tx, 'STUDENT', application.studentId, 'APPLICATION_STATUS_CHANGED',
      `Your application for "${application.listing.title}" has been updated to ${newStatus}.`
    );
    return app;
  });

  logAudit({ actorType: 'COMPANY', actorId: companyId, action: 'UPDATE_STATUS', resource: `Application:${applicationId}`, beforeState: { status: application.status }, afterState: { status: newStatus } });
  return updated;
}

/**
 * Bulk update application statuses.
 */
async function bulkUpdateStatus(companyId, applicationIds, newStatus) {
  const results = await prisma.$transaction(async (tx) => {
    const updated = [];
    for (const id of applicationIds) {
      const application = await tx.application.findUnique({
        where: { id },
        include: { listing: true },
      });
      if (!application || application.listing.companyId !== companyId) continue;

      const allowed = VALID_STATUS_TRANSITIONS[application.status] || [];
      if (!allowed.includes(newStatus)) continue;

      const app = await tx.application.update({ where: { id }, data: { status: newStatus } });
      await createNotification(tx, 'STUDENT', application.studentId, 'APPLICATION_STATUS_CHANGED',
        `Your application for "${application.listing.title}" has been updated to ${newStatus}.`
      );
      updated.push(app);
    }
    return updated;
  });

  return { updated: results.length, ids: results.map((a) => a.id) };
}

module.exports = { apply, getMyApplications, withdraw, updateStatus, bulkUpdateStatus };
