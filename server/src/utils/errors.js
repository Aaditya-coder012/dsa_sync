class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = status < 500;
  }
}
const badRequest = (message = 'Invalid request', details) => new AppError(400, 'BAD_REQUEST', message, details);
const unauthorized = (message = 'Authentication required') => new AppError(401, 'UNAUTHENTICATED', message);
const forbidden = (message = 'Forbidden', code = 'FORBIDDEN') => new AppError(403, code, message);
const notFound = (message = 'Not found') => new AppError(404, 'NOT_FOUND', message);
module.exports = { AppError, badRequest, unauthorized, forbidden, notFound };
