const env = require('../../config/env');
const User = require('../../models/User');
const { IDENTITY_SCOPES, createOAuthClient } = require('../../config/google');
const { AppError } = require('../../utils/errors');
const { randomToken, safeEqual } = require('../../utils/crypto');

// Only same-site relative paths may be used as post-login destinations (open-redirect protection).
function safeReturnPath(p, fallback = '/dashboard') {
  if (typeof p !== 'string' || p.length > 200) return fallback;
  if (!p.startsWith('/') || p.startsWith('//') || p.includes('\\') || p.includes('://') || /[\r\n]/.test(p)) return fallback;
  return p;
}

function startLogin(session, returnTo) {
  const state = randomToken(24);
  session.oauthState = state;
  session.returnTo = safeReturnPath(returnTo);
  const client = createOAuthClient(env.GOOGLE_AUTH_REDIRECT_URI);
  return client.generateAuthUrl({ scope: IDENTITY_SCOPES, state, access_type: 'online', prompt: 'select_account' });
}

async function findOrCreateUser(profile) {
  const email = String(profile.email).toLowerCase().trim();
  const attempt = async () => {
    let user = await User.findOne({ googleId: profile.sub });
    if (user) {
      user.name = profile.name || user.name;
      user.avatar = profile.picture || user.avatar;
      user.email = email;
      await user.save();
      return user;
    }
    const clash = await User.findOne({ email });
    if (clash) throw new AppError(409, 'ACCOUNT_CONFLICT', 'This email is already linked to a different Google account.');
    return User.create({ googleId: profile.sub, email, name: profile.name || email.split('@')[0], avatar: profile.picture || '' });
  };
  try { return await attempt(); } catch (err) {
    if (err?.code === 11000) return attempt(); // concurrent first login
    throw err;
  }
}

async function completeLogin({ code, state, expectedState }) {
  if (!code || !state || !expectedState || !safeEqual(state, expectedState)) {
    throw new AppError(400, 'INVALID_OAUTH_STATE', 'Sign-in session expired or was tampered with. Please try again.');
  }
  const client = createOAuthClient(env.GOOGLE_AUTH_REDIRECT_URI);
  let tokens;
  try { ({ tokens } = await client.getToken(code)); } catch {
    throw new AppError(400, 'OAUTH_EXCHANGE_FAILED', 'Google sign-in failed. Please try again.');
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(401, 'INVALID_ID_TOKEN', 'Could not verify your Google identity.');
  }
  if (!payload?.sub || !payload.email || payload.email_verified === false) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Your Google account email must be verified.');
  }
  return findOrCreateUser(payload);
}

// express-session callbacks -> promises
const regenerateSession = (req) => new Promise((res, rej) => req.session.regenerate((e) => (e ? rej(e) : res())));
const saveSession = (req) => new Promise((res, rej) => req.session.save((e) => (e ? rej(e) : res())));
const destroySession = (req) => new Promise((res, rej) => (req.session ? req.session.destroy((e) => (e ? rej(e) : res())) : res()));

module.exports = { safeReturnPath, startLogin, completeLogin, findOrCreateUser, regenerateSession, saveSession, destroySession };
