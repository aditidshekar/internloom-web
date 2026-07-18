const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const listingsService = require('./listings.service');

const create = asyncHandler(async (req, res) => {
  const listing = await listingsService.createListing(req.actor.id, req.body);
  res.status(201).json(success(listing));
});

const getAll = asyncHandler(async (req, res) => {
  // If student is logged in, pass their ID for match score computation
  const studentId = req.actor?.type === 'STUDENT' ? req.actor.id : null;
  const result = await listingsService.getListings(req.query, studentId);
  res.json(success(result));
});

const getOne = asyncHandler(async (req, res) => {
  const studentId = req.actor?.type === 'STUDENT' ? req.actor.id : null;
  const listing = await listingsService.getListingById(req.params.id, studentId);
  res.json(success(listing));
});

const update = asyncHandler(async (req, res) => {
  const listing = await listingsService.updateListing(req.actor.id, req.params.id, req.body);
  res.json(success(listing));
});

const remove = asyncHandler(async (req, res) => {
  await listingsService.deleteListing(req.actor.id, req.params.id);
  res.json(success({ message: 'Listing deleted' }));
});

const getApplicants = asyncHandler(async (req, res) => {
  const result = await listingsService.getApplicants(req.actor.id, req.params.id, req.query);
  res.json(success(result));
});

module.exports = { create, getAll, getOne, update, remove, getApplicants };
