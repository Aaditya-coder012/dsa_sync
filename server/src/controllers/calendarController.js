const env = require('../config/env');
const logger = require('../config/logger');
const Contest = require('../models/Contest');
const authService = require('../services/auth/authService');
const calendarService = require('../services/calendar/calendarService');
const calendarSync = require('../services/calendar/calendarSyncService');
const userService = require('../services/user/userService');
const { randomToken, safeEqual } = require('../utils/crypto');
const { sendSuccess } = require('../utils/apiResponse');
const { AppError, notFound } = require('../utils/errors');

const settingsRedirect = (res, result) => res.redirect(`${env.CLIENT_URL}/settings?calendar=${encodeURIComponent(result)}`);

exports.connect = async (req, res, next) => {
  try {
    const state = randomToken(24);
    req.session.calendarOauthState = state;
    const url = calendarService.buildConnectUrl({ state, loginHint: req.user.email });
    await authService.saveSession(req);
    res.redirect(url);
  } catch (err) { next(err); }
};

exports.callback = async (req, res) => {
  try {
    if (!req.user) return res.redirect(`${env.CLIENT_URL}/?auth=required`);
    if (req.query.error) return settingsRedirect(res, 'denied');
    const { code, state } = req.query;
    const expected = req.session.calendarOauthState;
    delete req.session.calendarOauthState;
    if (typeof code !== 'string' || typeof state !== 'string' || !expected || !safeEqual(state, expected)) return settingsRedirect(res, 'invalid_state');

    const tokens = await calendarService.exchangeCode(code);
    if (!calendarService.hasCalendarScope(tokens)) return settingsRedirect(res, 'scope_missing');
    const withToken = await userService.getByIdWithCalendarToken(req.user._id);
    if (!tokens.refresh_token && !withToken?.calendar?.encryptedRefreshToken) return settingsRedirect(res, 'no_refresh_token');

    await userService.saveCalendarConnection(req.user._id, { refreshToken: tokens.refresh_token, scopes: String(tokens.scope).split(/\s+/) });
    return settingsRedirect(res, 'connected');
  } catch (err) {
    logger.warn('Calendar authorization failed', { code: err.code, message: err.message });
    return settingsRedirect(res, 'error');
  }
};

exports.sync = async (req, res, next) => {
  try {
    const contest = await Contest.findById(req.validated.params.contestId);
    if (!contest) throw notFound('Contest not found');
    if (contest.endTime <= new Date()) throw new AppError(409, 'CONTEST_ENDED', 'This contest has already ended.');
    const user = await userService.getByIdWithCalendarToken(req.user._id);
    const { action, mapping } = await calendarSync.syncContestForUser({ user, contest });
    return sendSuccess(res, {
      action,
      sync: { status: mapping.status, syncedAt: mapping.syncedAt, googleEventId: mapping.googleEventId, reminderMinutes: 60 },
    }, { status: action === 'created' ? 201 : 200 });
  } catch (err) { next(err); }
};

exports.removeEvent = async (req, res, next) => {
  try {
    const user = await userService.getByIdWithCalendarToken(req.user._id);
    const { removed } = await calendarSync.removeContestFromCalendar({ user, contestId: req.validated.params.contestId });
    return sendSuccess(res, { removed });
  } catch (err) { next(err); }
};
