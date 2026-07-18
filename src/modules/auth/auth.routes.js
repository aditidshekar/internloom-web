const express = require('express');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const controller = require('./auth.controller');
const {
  studentRegisterSchema,
  companyRegisterSchema,
  verifyOtpSchema,
  loginSchema,
  refreshSchema,
  changeEmailSchema,
} = require('./auth.validation');

const router = express.Router();

router.post('/students/register', validate(studentRegisterSchema), controller.registerStudent);
router.post('/students/verify-otp', validate(verifyOtpSchema), controller.verifyOtp);
router.patch(
  '/students/me/email',
  requireAuth,
  requireRole('STUDENT'),
  validate(changeEmailSchema),
  controller.changeEmail
);

router.post('/companies/register', validate(companyRegisterSchema), controller.registerCompany);

router.post('/login', validate(loginSchema), controller.login);
router.post('/refresh', validate(refreshSchema), controller.refresh);
router.post('/logout', validate(refreshSchema), controller.logout);

module.exports = router;
