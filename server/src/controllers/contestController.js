const contestService = require('../services/contest/contestService');
const { sendSuccess } = require('../utils/apiResponse');

exports.list = async (req, res, next) => {
  try {
    const { items, total, page, limit, sourceHealth } = await contestService.listContests(req.validated.query, req.user || null);
    return sendSuccess(res, { contests: items }, {
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), serverTime: new Date().toISOString(), sourceHealth },
    });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const { contest, sourceHealth } = await contestService.getContest(req.validated.params.id, req.user || null);
    return sendSuccess(res, { contest }, { meta: { serverTime: new Date().toISOString(), sourceHealth } });
  } catch (err) { next(err); }
};
