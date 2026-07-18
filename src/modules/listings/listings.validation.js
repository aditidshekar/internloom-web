const { z } = require('zod');

const locationEnum = z.enum(['REMOTE', 'HYBRID', 'ON_SITE']);
const statusEnum = z.enum(['DRAFT', 'ACTIVE', 'CLOSED']);

const createListingSchema = z.object({
  title:               z.string().min(1).max(200),
  description:         z.string().min(1).max(5000),
  requiredSkills:      z.array(z.string().min(1)).min(1).max(20),
  preferredSkills:     z.array(z.string().min(1)).max(20).optional().default([]),
  stipend:             z.number().int().min(0).optional().nullable(),
  location:            locationEnum,
  applicationDeadline: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  maxApplicants:       z.number().int().min(1).max(10000),
  status:              z.literal('DRAFT').optional().default('DRAFT'),
});

const updateListingSchema = z.object({
  title:               z.string().min(1).max(200).optional(),
  description:         z.string().min(1).max(5000).optional(),
  requiredSkills:      z.array(z.string().min(1)).min(1).max(20).optional(),
  preferredSkills:     z.array(z.string().min(1)).max(20).optional(),
  stipend:             z.number().int().min(0).optional().nullable(),
  location:            locationEnum.optional(),
  applicationDeadline: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  maxApplicants:       z.number().int().min(1).max(10000).optional(),
  status:              statusEnum.optional(),
});

const queryListingsSchema = z.object({
  search:   z.string().optional(),
  skills:   z.string().optional(),         // comma-separated
  location: locationEnum.optional(),
  status:   statusEnum.optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
  page:     z.coerce.number().int().min(1).optional(),
  limit:    z.coerce.number().int().min(1).max(100).optional(),
  sortBy:   z.enum(['createdAt', 'applicationDeadline', 'stipend', 'matchScore']).optional(),
  sortOrder:z.enum(['asc', 'desc']).optional(),
}).optional();

module.exports = { createListingSchema, updateListingSchema, queryListingsSchema };
