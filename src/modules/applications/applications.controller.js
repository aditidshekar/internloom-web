const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const applicationsService = require('./applications.service');

const apply = asyncHandler(async (req, res) => {
  const application = await applicationsService.apply(req.actor.id, req.body.listingId);
  res.status(201).json(success(application));
});

const getMyApplications = asyncHandler(async (req, res) => {
  const result = await applicationsService.getMyApplications(req.actor.id, req.query);
  res.json(success(result));
});

const withdraw = asyncHandler(async (req, res) => {
  const result = await applicationsService.withdraw(req.actor.id, req.params.id);
  res.json(success(result));
});

const updateStatus = asyncHandler(async (req, res) => {
  const application = await applicationsService.updateStatus(req.actor.id, req.params.id, req.body.status);
  res.json(success(application));
});

const bulkUpdate = asyncHandler(async (req, res) => {
  const result = await applicationsService.bulkUpdateStatus(
    req.actor.id,
    req.body.applicationIds,
    req.body.status
  );
  res.json(success(result));
});

module.exports = { apply, getMyApplications, withdraw, updateStatus, bulkUpdate };
