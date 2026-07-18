const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/response');
const notificationsService = require('./notifications.service');

const getAll = asyncHandler(async (req, res) => {
  const result = await notificationsService.getNotifications(req.actor.type, req.actor.id, req.query);
  res.json(success(result));
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationsService.markRead(req.actor.type, req.actor.id, req.params.id);
  res.json(success(notification));
});

const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationsService.markAllRead(req.actor.type, req.actor.id);
  res.json(success(result));
});

module.exports = { getAll, markRead, markAllRead };
