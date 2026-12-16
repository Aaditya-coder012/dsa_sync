const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { sendError } = require('../utils/apiResponse');

const make = (windowMs, limit) =>
  rateLimit({
    windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => env.isTest,
    handler: (req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Please slow down.'),
  });

module.exports = {
  apiLimiter: make(60 * 1000, 120),
  authLimiter: make(15 * 60 * 1000, 30),
  syncLimiter: make(60 * 1000, 30),
};
