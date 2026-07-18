const { z } = require('zod');

const updateProfileSchema = z.object({
  name:           z.string().min(1).max(100).optional(),
  college:        z.string().min(1).max(200).optional(),
  branch:         z.string().min(1).max(100).optional(),
  graduationYear: z.number().int().min(2000).max(2040).optional(),
  cgpa:           z.number().min(0).max(10).optional(),
  githubUrl:      z.string().url().optional().nullable(),
  linkedinUrl:    z.string().url().optional().nullable(),
  bio:            z.string().max(500).optional().nullable(),
  resumeUrl:      z.string().url().optional().nullable(),
  // Array of skill names (lowercase, normalized by service)
  skills:         z.array(z.string().min(1).max(100)).max(30).optional(),
});

module.exports = { updateProfileSchema };
