const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const auditService = require('./audit.service');

const getLogs = asyncHandler(async (req, res) => {
  const result = await auditService.getAuditLogs(req.query);
  res.json(success(result));
});

module.exports = { getLogs };
