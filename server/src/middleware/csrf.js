const env = require('../config/env');
const { AppError } = require('../utils/errors');

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

// State-changing requests must carry a custom header (cannot be set cross-site without a CORS preflight,
// which our allowlist rejects) AND, if the browser sent an Origin, it must be our client origin.
module.exports = function csrfGuard(req, res, next) {
  if (SAFE.has(req.method)) return next();
  if (req.get('x-requested-with') !== 'dsa-sync') return next(new AppError(403, 'CSRF_REJECTED', 'Missing CSRF header'));
  const origin = req.get('origin');
  if (origin && origin !== env.CLIENT_ORIGIN) return next(new AppError(403, 'CSRF_REJECTED', 'Origin not allowed'));
  next();
};
