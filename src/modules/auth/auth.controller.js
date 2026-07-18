const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const authService = require('./auth.service');

const registerStudent = asyncHandler(async (req, res) => {
  const result = await authService.registerStudent(req.body);
  return success(res, { data: result, statusCode: 201 });
});

const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyStudentOtp(req.body);
  return success(res, { data: result });
});

const changeEmail = asyncHandler(async (req, res) => {
  const result = await authService.changeStudentEmail(req.actor.id, req.body.newEmail);
  return success(res, { data: result });
});

const registerCompany = asyncHandler(async (req, res) => {
  const result = await authService.registerCompany(req.body);
  return success(res, { data: result, statusCode: 201 });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return success(res, { data: result });
});

const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refresh(req.body);
  return success(res, { data: result });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.body);
  return success(res, { data: { loggedOut: true } });
});

module.exports = { registerStudent, verifyOtp, changeEmail, registerCompany, login, refresh, logout };
