const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const studentsService = require('./students.service');

const getMe = asyncHandler(async (req, res) => {
  const profile = await studentsService.getProfile(req.actor.id);
  res.json(success(profile));
});

const updateMe = asyncHandler(async (req, res) => {
  const profile = await studentsService.updateProfile(req.actor.id, req.body);
  res.json(success(profile));
});

const deleteMe = asyncHandler(async (req, res) => {
  await studentsService.deleteProfile(req.actor.id);
  res.json(success({ message: 'Account deleted successfully' }));
});

module.exports = { getMe, updateMe, deleteMe };
