const { PLATFORMS } = require('../constants/platforms');
const userService = require('../services/user/userService');
const { sendSuccess } = require('../utils/apiResponse');

exports.list = (req, res) => sendSuccess(res, { platforms: PLATFORMS.map(({ id, name }) => ({ id, name })) });

exports.updatePreferences = async (req, res, next) => {
  try {
    const user = await userService.updatePreferences(req.user._id, req.validated.body);
    return sendSuccess(res, { user: userService.toPublicUser(user) });
  } catch (err) { next(err); }
};
