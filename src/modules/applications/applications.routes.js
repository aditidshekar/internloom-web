const { Router } = require('express');
const { requireAuth, requireRole, requireVerified } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { createApplicationSchema, updateStatusSchema, bulkUpdateSchema } = require('./applications.validation');
const { apply, getMyApplications, withdraw, updateStatus, bulkUpdate } = require('./applications.controller');

const router = Router();

// Student routes
router.post('/',             requireAuth, requireRole('STUDENT'), requireVerified, validate(createApplicationSchema), apply);
router.get('/me',            requireAuth, requireRole('STUDENT'), getMyApplications);
router.patch('/:id/withdraw',requireAuth, requireRole('STUDENT'), withdraw);

// Company routes
router.patch('/bulk',        requireAuth, requireRole('COMPANY'), validate(bulkUpdateSchema), bulkUpdate);
router.patch('/:id/status',  requireAuth, requireRole('COMPANY'), validate(updateStatusSchema), updateStatus);

module.exports = router;
