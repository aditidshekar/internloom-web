const prisma = require('../config/db');

/**
 * Fire-and-forget audit log insert.
 * Errors are swallowed so they never affect the calling request.
 *
 * @param {{ actorType: string, actorId: string, action: string, resource: string, beforeState?: object, afterState?: object }} opts
 */
async function logAudit({ actorType, actorId, action, resource, beforeState, afterState }) {
  try {
    await prisma.auditLog.create({
      data: {
        actorType,
        actorId,
        action,
        resource,
        beforeState: beforeState ?? undefined,
        afterState:  afterState  ?? undefined,
      },
    });
  } catch (err) {
    // Never let audit failures crash the main request
    console.error('[AuditLogger] Failed to write audit log:', err.message);
  }
}

module.exports = { logAudit };
