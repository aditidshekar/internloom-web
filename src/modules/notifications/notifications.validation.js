const { z } = require('zod');

const queryNotificationsSchema = z.object({
  page:   z.coerce.number().int().min(1).optional(),
  limit:  z.coerce.number().int().min(1).max(100).optional(),
  isRead: z.enum(['true', 'false']).optional(),
}).optional();

module.exports = { queryNotificationsSchema };
