const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { logAudit } = require('../../utils/auditLogger');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { calculateMatchScore } = require('../../utils/matchingEngine');

// Valid state machine transitions
const VALID_TRANSITIONS = {
  DRAFT:   ['ACTIVE'],
  ACTIVE:  ['CLOSED'],
  CLOSED:  [],          // manual re-open not allowed; only auto-reopen via applicant withdrawal
};

/**
 * Resolve skill names to Skill records (upsert).
 */
async function resolveSkills(tx, names) {
  return Promise.all(
    names.map((name) =>
      tx.skill.upsert({
        where:  { name: name.toLowerCase().trim() },
        create: { name: name.toLowerCase().trim() },
        update: {},
      })
    )
  );
}

/**
 * Create a listing (companies only, must be pre-approved to set ACTIVE).
 */
async function createListing(companyId, data) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw ApiError.notFound('Company not found');

  // Only pre-approved companies can create ACTIVE listings
  // (they can always create DRAFT)
  const status = data.status || 'DRAFT';

  const listing = await prisma.$transaction(async (tx) => {
    const newListing = await tx.listing.create({
      data: {
        companyId,
        title: data.title,
        description: data.description,
        stipend: data.stipend ?? null,
        location: data.location,
        applicationDeadline: new Date(data.applicationDeadline),
        maxApplicants: data.maxApplicants,
        status: company.isPreApproved ? status : 'DRAFT',
      },
    });

    // Resolve and create required skills
    const reqSkills = await resolveSkills(tx, data.requiredSkills || []);
    const prefSkills = await resolveSkills(tx, data.preferredSkills || []);

    await tx.listingSkill.createMany({
      data: [
        ...reqSkills.map((s) => ({ listingId: newListing.id, skillId: s.id, requirement: 'REQUIRED' })),
        ...prefSkills.map((s) => ({ listingId: newListing.id, skillId: s.id, requirement: 'PREFERRED' })),
      ],
      skipDuplicates: true,
    });

    return tx.listing.findUnique({
      where: { id: newListing.id },
      include: {
        requiredSkills: { include: { skill: true } },
        company: { select: { companyName: true, email: true } },
      },
    });
  }, { timeout: 20000 });

  logAudit({ actorType: 'COMPANY', actorId: companyId, action: 'CREATE', resource: `Listing:${listing.id}`, afterState: listing });

  // If newly ACTIVE, notify high-matching students
  if (listing.status === 'ACTIVE') {
    notifyHighMatchStudents(listing).catch(() => {});
  }

  return formatListing(listing);
}

/**
 * Get paginated listings with optional filtering and match scores.
 */
async function getListings(query = {}, studentId) {
  const { page, limit, skip } = parsePagination(query);
  const { search, skills, location, status, minScore, sortBy = 'createdAt', sortOrder = 'desc' } = query;

  // Build Prisma where clause
  const where = {};
  if (search) {
    where.OR = [
      { title:       { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (location) where.location = location;
  if (status)   where.status   = status;

  if (skills) {
    const skillNames = skills.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (skillNames.length > 0) {
      where.requiredSkills = {
        some: { skill: { name: { in: skillNames } } },
      };
    }
  }

  // Fetch student for match score computation
  let student = null;
  if (studentId) {
    student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { skills: { include: { skill: true } } },
    });
  }

  // Determine DB sort (matchScore is computed, so sort in-memory after fetch)
  const dbSortBy = ['createdAt', 'applicationDeadline', 'stipend'].includes(sortBy) ? sortBy : 'createdAt';
  const listings = await prisma.listing.findMany({
    where,
    include: {
      requiredSkills: { include: { skill: true } },
      company: { select: { companyName: true, email: true } },
    },
    orderBy: { [dbSortBy]: sortOrder },
  });

  // Attach match scores
  let enriched = listings.map((l) => ({
    ...formatListing(l),
    matchScore: student ? calculateMatchScore(student, l) : null,
  }));

  // Filter by minScore
  if (minScore !== undefined && student) {
    enriched = enriched.filter((l) => l.matchScore >= minScore);
  }

  // Sort by matchScore if requested
  if (sortBy === 'matchScore' && student) {
    enriched.sort((a, b) => sortOrder === 'desc' ? b.matchScore - a.matchScore : a.matchScore - b.matchScore);
  }

  const total = enriched.length;
  const paginated = enriched.slice(skip, skip + limit);

  return {
    items: paginated,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Get single listing by ID with optional match score.
 */
async function getListingById(id, studentId) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      requiredSkills: { include: { skill: true } },
      company: { select: { companyName: true, email: true } },
    },
  });
  if (!listing) throw ApiError.notFound('Listing not found');

  let matchScore = null;
  if (studentId) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { skills: { include: { skill: true } } },
    });
    if (student) matchScore = calculateMatchScore(student, listing);
  }

  return { ...formatListing(listing), matchScore };
}

/**
 * Update a listing with state machine enforcement.
 */
async function updateListing(companyId, listingId, data) {
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { requiredSkills: { include: { skill: true } } },
  });
  if (!listing) throw ApiError.notFound('Listing not found');
  if (listing.companyId !== companyId) throw ApiError.forbidden('You do not own this listing');

  // State machine validation
  if (data.status && data.status !== listing.status) {
    const allowed = VALID_TRANSITIONS[listing.status] || [];
    if (!allowed.includes(data.status)) {
      throw ApiError.badRequest(
        `Invalid status transition: ${listing.status} → ${data.status}. Allowed: ${allowed.join(', ') || 'none'}`
      );
    }
    // Pre-approval gate: can only go DRAFT→ACTIVE if pre-approved
    if (data.status === 'ACTIVE') {
      const company = await prisma.company.findUnique({ where: { id: companyId } });
      if (!company.isPreApproved) {
        throw ApiError.forbidden('Company must be pre-approved before activating a listing');
      }
    }
  }

  const { requiredSkills, preferredSkills, ...scalarFields } = data;
  if (data.applicationDeadline) scalarFields.applicationDeadline = new Date(data.applicationDeadline);

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.listing.update({
      where: { id: listingId },
      data: scalarFields,
    });

    // Replace skills if provided
    if (requiredSkills !== undefined || preferredSkills !== undefined) {
      await tx.listingSkill.deleteMany({ where: { listingId } });
      const reqS = await resolveSkills(tx, requiredSkills ?? listing.requiredSkills.filter(ls => ls.requirement === 'REQUIRED').map(ls => ls.skill.name));
      const prefS = await resolveSkills(tx, preferredSkills ?? listing.requiredSkills.filter(ls => ls.requirement === 'PREFERRED').map(ls => ls.skill.name));
      await tx.listingSkill.createMany({
        data: [
          ...reqS.map((s) => ({ listingId, skillId: s.id, requirement: 'REQUIRED' })),
          ...prefS.map((s) => ({ listingId, skillId: s.id, requirement: 'PREFERRED' })),
        ],
        skipDuplicates: true,
      });
    }

    return tx.listing.findUnique({
      where: { id: listingId },
      include: {
        requiredSkills: { include: { skill: true } },
        company: { select: { companyName: true, email: true } },
      },
    });
  }, { timeout: 20000 });

  logAudit({ actorType: 'COMPANY', actorId: companyId, action: 'UPDATE', resource: `Listing:${listingId}`, beforeState: listing, afterState: updated });

  // Notify high-match students if listing just became ACTIVE
  if (data.status === 'ACTIVE' && listing.status !== 'ACTIVE') {
    notifyHighMatchStudents(updated).catch(() => {});
  }

  return formatListing(updated);
}

/**
 * Delete a listing (must own it).
 */
async function deleteListing(companyId, listingId) {
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing) throw ApiError.notFound('Listing not found');
  if (listing.companyId !== companyId) throw ApiError.forbidden('You do not own this listing');

  await prisma.listing.delete({ where: { id: listingId } });
  logAudit({ actorType: 'COMPANY', actorId: companyId, action: 'DELETE', resource: `Listing:${listingId}`, beforeState: listing });
}

/**
 * Get applicants for a listing (company only, with match scores).
 */
async function getApplicants(companyId, listingId, query = {}) {
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { requiredSkills: { include: { skill: true } } },
  });
  if (!listing) throw ApiError.notFound('Listing not found');
  if (listing.companyId !== companyId) throw ApiError.forbidden('You do not own this listing');

  const { page, limit, skip } = parsePagination(query);

  const [applications, total] = await prisma.$transaction([
    prisma.application.findMany({
      where: { listingId },
      include: {
        student: {
          include: { skills: { include: { skill: true } } },
        },
      },
      orderBy: { appliedAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.application.count({ where: { listingId } }),
  ]);

  const items = applications.map((app) => {
    const { passwordHash, otpCode, otpExpiresAt, ...safeStudent } = app.student;
    const matchScore = calculateMatchScore(app.student, listing);
    return {
      applicationId: app.id,
      status: app.status,
      appliedAt: app.appliedAt,
      matchScore,
      student: {
        ...safeStudent,
        skills: app.student.skills.map((ss) => ss.skill.name),
      },
    };
  });

  return { items, pagination: buildPaginationMeta(total, page, limit) };
}

// --- Internal helpers ---

function formatListing(listing) {
  const requiredSkills  = listing.requiredSkills.filter((ls) => ls.requirement === 'REQUIRED').map((ls) => ls.skill.name);
  const preferredSkills = listing.requiredSkills.filter((ls) => ls.requirement === 'PREFERRED').map((ls) => ls.skill.name);
  const { requiredSkills: _, ...rest } = listing;
  return { ...rest, requiredSkills, preferredSkills };
}

/**
 * Notify students with matchScore > 70 when a listing becomes ACTIVE.
 */
async function notifyHighMatchStudents(listing) {
  const students = await prisma.student.findMany({
    where: { emailVerified: true },
    include: { skills: { include: { skill: true } } },
  });

  const notifications = students
    .map((s) => ({ student: s, score: calculateMatchScore(s, listing) }))
    .filter((x) => x.score > 70)
    .map((x) => ({
      recipientType: 'STUDENT',
      recipientId: x.student.id,
      type: 'NEW_MATCH',
      message: `New listing "${listing.title}" matches your profile with a score of ${x.score}/100!`,
    }));

  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications, skipDuplicates: true });
  }
}

module.exports = {
  createListing,
  getListings,
  getListingById,
  updateListing,
  deleteListing,
  getApplicants,
};
