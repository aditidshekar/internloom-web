const { z } = require('zod');

const createApplicationSchema = z.object({
  listingId: z.string().min(1),
});

const updateStatusSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'OFFER_EXTENDED']),
});

const bulkUpdateSchema = z.object({
  applicationIds: z.array(z.string()).min(1).max(100),
  status: z.enum(['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'OFFER_EXTENDED']),
});

const queryApplicationsSchema = z.object({
  page:  z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).optional();

module.exports = { createApplicationSchema, updateStatusSchema, bulkUpdateSchema, queryApplicationsSchema };
