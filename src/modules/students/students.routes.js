const { Router } = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { updateProfileSchema } = require('./students.validation');
const { getMe, updateMe, deleteMe } = require('./students.controller');

const router = Router();

router.get('/me',    requireAuth, requireRole('STUDENT'), getMe);
router.patch('/me',  requireAuth, requireRole('STUDENT'), validate(updateProfileSchema), updateMe);
router.delete('/me', requireAuth, requireRole('STUDENT'), deleteMe);

module.exports = router;
