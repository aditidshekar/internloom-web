const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

/**
 * Get paginated notifications for the authenticated actor.
 */
async function getNotifications(actorType, actorId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = { recipientType: actorType, recipientId: actorId };

  if (query.isRead !== undefined) {
    where.isRead = query.isRead === 'true';
  }

  const [notifications, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where }),
  ]);

  return { items: notifications, pagination: buildPaginationMeta(total, page, limit) };
}

/**
 * Mark a single notification as read (must belong to the actor).
 */
async function markRead(actorType, actorId, notificationId) {
  const notification = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!notification) throw ApiError.notFound('Notification not found');
  if (notification.recipientType !== actorType || notification.recipientId !== actorId) {
    throw ApiError.forbidden('You do not own this notification');
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

/**
 * Mark all notifications as read for an actor.
 */
async function markAllRead(actorType, actorId) {
  const { count } = await prisma.notification.updateMany({
    where: { recipientType: actorType, recipientId: actorId, isRead: false },
    data: { isRead: true },
  });
  return { markedRead: count };
}

module.exports = { getNotifications, markRead, markAllRead };
