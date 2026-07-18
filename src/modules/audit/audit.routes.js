const { Router } = require('express');
const { requireAuth } = require('../../middleware/auth');
const { getLogs } = require('./audit.controller');

const router = Router();

// Admin-only route — uses a simple token check via env variable
// In production this would use requireRole('ADMIN'), but ADMIN is not an auth actor type yet
router.get('/', requireAuth, adminGuard, getLogs);

function adminGuard(req, res, next) {
  const adminToken = process.env.ADMIN_SECRET;
  const provided = req.headers['x-admin-secret'];
  if (!adminToken || provided !== adminToken) {
    return res.status(403).json({
      success: false,
      data: null,
      error: { code: 'FORBIDDEN', message: 'Admin access required' },
    });
  }
  next();
}

module.exports = router;
