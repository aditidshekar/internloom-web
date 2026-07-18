const { Router } = require('express');
const { requireAuth } = require('../../middleware/auth');
const { getAll, markRead, markAllRead } = require('./notifications.controller');

const router = Router();

router.get('/',            requireAuth, getAll);
router.patch('/read-all',  requireAuth, markAllRead);   // must be before /:id
router.patch('/:id/read',  requireAuth, markRead);

module.exports = router;
