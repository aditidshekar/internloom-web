const { z } = require('zod');

const updateCompanySchema = z.object({
  companyName: z.string().min(1).max(200).optional(),
});

module.exports = { updateCompanySchema };
