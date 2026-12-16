const env = require('../config/env');
const logger = require('../config/logger');
const authService = require('../services/auth/authService');
const { toPublicUser } = require('../services/user/userService');
const { sendSuccess } = require('../utils/apiResponse');
const { AppError } = require('../utils/errors');

const SESSION_COOKIE = 'dsasync.sid';
const clientRedirect = (res, path, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return res.redirect(`${env.CLIENT_URL}${path}${qs ? `?${qs}` : ''}`);
};

exports.startGoogleLogin = async (req, res, next) => {
  try {
    const url = authService.startLogin(req.session, req.query.returnTo);
    await authService.saveSession(req);
    res.redirect(url);
  } catch (err) { next(err); }
};

exports.googleCallback = async (req, res) => {
  try {
    if (req.query.error) return clientRedirect(res, '/auth/callback', { error: 'access_denied' });
    const { code, state } = req.query;
    if (typeof code !== 'string' || typeof state !== 'string') throw new AppError(400, 'INVALID_OAUTH_STATE', 'Missing code or state');
    const returnTo = req.session.returnTo;
    const expectedState = req.session.oauthState;
    delete req.session.oauthState;
    delete req.session.returnTo;
    const user = await authService.completeLogin({ code, state, expectedState });
    await authService.regenerateSession(req); // new session id on login (fixation protection)
    req.session.userId = String(user._id);
    await authService.saveSession(req);
    return clientRedirect(res, '/auth/callback', { next: authService.safeReturnPath(returnTo) });
  } catch (err) {
    logger.warn('Google sign-in failed', { code: err.code, message: err.message });
    return clientRedirect(res, '/auth/callback', { error: err.expose ? err.code : 'SIGNIN_FAILED' });
  }
};

exports.logout = async (req, res, next) => {
  try {
    await authService.destroySession(req);
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/' });
    return sendSuccess(res, { loggedOut: true });
  } catch (err) { next(err); }
};

exports.me = (req, res) => sendSuccess(res, { user: toPublicUser(req.user) });
exports.SESSION_COOKIE = SESSION_COOKIE;
