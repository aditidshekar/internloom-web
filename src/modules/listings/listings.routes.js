const { Router } = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { createListingSchema, updateListingSchema } = require('./listings.validation');
const { create, getAll, getOne, update, remove, getApplicants } = require('./listings.controller');

const router = Router();

// Companies manage their listings
router.post('/',                requireAuth, requireRole('COMPANY'), validate(createListingSchema), create);
router.get('/',                 requireAuth, getAll);
router.get('/:id',              requireAuth, getOne);
router.patch('/:id',            requireAuth, requireRole('COMPANY'), validate(updateListingSchema), update);
router.delete('/:id',           requireAuth, requireRole('COMPANY'), remove);
router.get('/:id/applicants',   requireAuth, requireRole('COMPANY'), getApplicants);

module.exports = router;
