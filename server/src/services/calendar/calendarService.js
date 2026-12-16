const crypto = require('crypto');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { CALENDAR_SCOPE, CALENDAR_SCOPES, createOAuthClient, createCalendarApi } = require('../../config/google');
const { AppError } = require('../../utils/errors');
const { withRetry } = require('../../utils/retry');
const { decrypt } = require('../../utils/crypto');

class CalendarError extends AppError {
  // kind: auth | not_found | conflict | rate_limit | transient | other
  constructor(kind, message, { status = 502, code = 'CALENDAR_SYNC_FAILED', retryable = false, cause } = {}) {
    super(status, code, message);
    this.name = 'CalendarError';
    this.kind = kind;
    this.retryable = retryable;
    if (cause) this.cause = cause;
  }
}

function toCalendarError(err) {
  const status = err?.code ?? err?.response?.status;
  const data = err?.response?.data;
  const text = `${data?.error || ''} ${data?.error_description || ''} ${err?.message || ''}`;
  const reason = data?.error?.errors?.[0]?.reason || data?.error?.status || '';
  if (/invalid_grant/i.test(text) || status === 401 || reason === 'insufficientPermissions' || /insufficient permission/i.test(text)) {
    return new CalendarError('auth', 'Google Calendar access was revoked or expired. Please reconnect your calendar.', { status: 403, code: 'CALENDAR_REAUTH_REQUIRED', cause: err });
  }
  if (status === 404 || status === 410) return new CalendarError('not_found', 'Calendar event not found', { status: 404, code: 'CALENDAR_EVENT_NOT_FOUND', cause: err });
  if (status === 409) return new CalendarError('conflict', 'Calendar event already exists', { status: 409, code: 'CALENDAR_EVENT_EXISTS', cause: err });
  if (status === 429 || ['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded'].includes(reason)) {
    return new CalendarError('rate_limit', 'Google Calendar rate limit reached, try again shortly.', { status: 503, retryable: true, cause: err });
  }
  if (status >= 500 || ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(err?.code)) {
    return new CalendarError('transient', 'Google Calendar is temporarily unavailable.', { status: 502, retryable: true, cause: err });
  }
  return new CalendarError('other', 'Google Calendar request failed', { cause: err });
}

function buildConnectUrl({ state, loginHint }) {
  const client = createOAuthClient(env.GOOGLE_CALENDAR_REDIRECT_URI);
  return client.generateAuthUrl({
    access_type: 'offline', // needed for a refresh token
    prompt: 'consent', // forces a refresh token even on re-authorization
    include_granted_scopes: true,
    scope: CALENDAR_SCOPES,
    state,
    login_hint: loginHint,
  });
}

async function exchangeCode(code) {
  const client = createOAuthClient(env.GOOGLE_CALENDAR_REDIRECT_URI);
  try {
    const { tokens } = await client.getToken(code);
    return tokens;
  } catch (err) {
    throw new AppError(400, 'CALENDAR_AUTH_FAILED', 'Google rejected the authorization code. Please try connecting again.');
  }
}

const hasCalendarScope = (tokens) => String(tokens?.scope || '').split(/\s+/).includes(CALENDAR_SCOPE);

// Deterministic id: a retry after "Google succeeded but our DB write failed" hits 409 instead of creating a duplicate.
// Google event ids allow base32hex (a-v, 0-9); hex digits and the "dsa" prefix are valid.
const deterministicEventId = (userId, contestId) =>
  'dsa' + crypto.createHash('sha256').update(`${userId}:${contestId}`).digest('hex').slice(0, 40);

// Returns a per-user client exposing only what the sync service needs (easy to mock in tests).
async function createCalendarClient(user) {
  const stored = user.calendar?.encryptedRefreshToken;
  if (!stored) throw new CalendarError('auth', 'Google Calendar is not connected.', { status: 403, code: 'CALENDAR_NOT_CONNECTED' });
  const auth = createOAuthClient(env.GOOGLE_CALENDAR_REDIRECT_URI);
  auth.setCredentials({ refresh_token: decrypt(stored) });
  const api = createCalendarApi(auth);

  const call = (fn) =>
    withRetry(async () => { try { return await fn(); } catch (e) { throw toCalendarError(e); } }, {
      retries: 3,
      baseDelayMs: 700,
      shouldRetry: (e) => e instanceof CalendarError && e.retryable,
      onRetry: (e, n) => logger.warn('Google Calendar retry', { attempt: n, kind: e.kind }),
    });

  return {
    insert: (p) => call(() => api.events.insert(p)),
    update: (p) => call(() => api.events.update(p)),
    get: (p) => call(() => api.events.get(p)),
    remove: (p) => call(() => api.events.delete(p)),
  };
}

module.exports = { CalendarError, toCalendarError, buildConnectUrl, exchangeCode, hasCalendarScope, deterministicEventId, createCalendarClient };
