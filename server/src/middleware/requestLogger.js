const crypto = require('crypto');
const logger = require('../config/logger');

module.exports = function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    logger[res.statusCode >= 500 ? 'error' : 'info']('request', { id: req.id, method: req.method, path: req.path, status: res.statusCode, ms: Math.round(ms) });
  });
  next();
};
