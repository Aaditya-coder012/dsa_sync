const { ZodError } = require('zod');
const logger = require('../config/logger');
const { AppError } = require('../utils/errors');
const { sendError } = require('../utils/apiResponse');

const notFoundHandler = (req, res) => sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = 500, code = 'INTERNAL_ERROR', message = 'Something went wrong on our side.', details;

  if (err instanceof AppError) ({ status, code, message, details } = err);
  else if (err instanceof ZodError) {
    status = 400; code = 'VALIDATION_ERROR'; message = 'Request validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err?.type === 'entity.parse.failed') { status = 400; code = 'INVALID_JSON'; message = 'Request body is not valid JSON'; }
  else if (err?.type === 'entity.too.large') { status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body too large'; }
  else if (err?.name === 'CastError') { status = 400; code = 'INVALID_ID'; message = 'Invalid identifier'; }
  else if (err?.name === 'ValidationError') { status = 400; code = 'VALIDATION_ERROR'; message = 'Request validation failed'; }

  if (status >= 500) logger.error('Unhandled error', { id: req.id, path: req.path, err });
  return sendError(res, status, code, message, details); // never leaks stacks or internals
}

module.exports = { notFoundHandler, errorHandler };
