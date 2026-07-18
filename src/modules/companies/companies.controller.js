const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const companiesService = require('./companies.service');

const getMe = asyncHandler(async (req, res) => {
  const profile = await companiesService.getProfile(req.actor.id);
  res.json(success(profile));
});

const updateMe = asyncHandler(async (req, res) => {
  const profile = await companiesService.updateProfile(req.actor.id, req.body);
  res.json(success(profile));
});

module.exports = { getMe, updateMe };
