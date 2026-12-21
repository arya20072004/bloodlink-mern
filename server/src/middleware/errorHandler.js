const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(404, 'Route not found'));
}

// Converts any error into an AppError, or returns null if it was unexpected.
function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err.type === 'entity.parse.failed') {
    return new AppError(400, 'Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return new AppError(413, 'Request body is too large');
  }
  return null;
}

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const known = toAppError(err);
  if (!known) console.error(err);

  const { statusCode, message, details } =
    known || new AppError(500, 'Something went wrong. Please try again.');
  return res.status(statusCode).json({ error: { message, details } });
}

module.exports = { notFound, errorHandler };
