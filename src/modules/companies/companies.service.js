const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { logAudit } = require('../../utils/auditLogger');

async function getProfile(companyId) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      email: true,
      companyName: true,
      isPreApproved: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!company) throw ApiError.notFound('Company not found');
  return company;
}

async function updateProfile(companyId, data) {
  const before = await prisma.company.findUnique({ where: { id: companyId } });

  const company = await prisma.company.update({
    where: { id: companyId },
    data,
    select: {
      id: true,
      email: true,
      companyName: true,
      isPreApproved: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  logAudit({
    actorType: 'COMPANY',
    actorId: companyId,
    action: 'UPDATE',
    resource: `Company:${companyId}`,
    beforeState: before,
    afterState: company,
  });

  return company;
}

module.exports = { getProfile, updateProfile };
