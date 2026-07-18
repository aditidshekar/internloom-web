const { Router } = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { updateCompanySchema } = require('./companies.validation');
const { getMe, updateMe } = require('./companies.controller');

const router = Router();

router.get('/me',   requireAuth, requireRole('COMPANY'), getMe);
router.patch('/me', requireAuth, requireRole('COMPANY'), validate(updateCompanySchema), updateMe);

module.exports = router;
