const { z } = require('zod');

const studentRegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).optional(),
});

const companyRegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  companyName: z.string().min(1, 'companyName is required'),
});

const verifyOtpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  actorType: z.enum(['STUDENT', 'COMPANY']),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const changeEmailSchema = z.object({
  newEmail: z.string().email(),
});

module.exports = {
  studentRegisterSchema,
  companyRegisterSchema,
  verifyOtpSchema,
  loginSchema,
  refreshSchema,
  changeEmailSchema,
};
