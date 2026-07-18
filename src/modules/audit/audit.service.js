const prisma = require('../../config/db');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

async function getAuditLogs(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (query.actorType) where.actorType = query.actorType;
  if (query.actorId)   where.actorId   = query.actorId;
  if (query.action)    where.action     = query.action;
  if (query.resource)  where.resource   = { contains: query.resource };

  const [logs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items: logs, pagination: buildPaginationMeta(total, page, limit) };
}

module.exports = { getAuditLogs };
