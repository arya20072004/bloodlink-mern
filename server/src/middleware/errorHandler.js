const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { DUPLICATE_KEY } = require('../utils/constants');

// Errors that mean the database can't be reached at all, e.g. Atlas blocking a changed IP address.
const DATABASE_UNREACHABLE = new Set([
  'MongooseServerSelectionError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
]);

const isDatabaseUnreachable = (err) =>
  DATABASE_UNREACHABLE.has(err.name) ||
  // Mongoose holds queries while disconnected and gives up after bufferTimeoutMS (10 seconds).
  (err instanceof mongoose.Error && /buffering timed out/.test(err.message));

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
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((fieldError) => ({
      field: fieldError.path,
      // Cast messages describe database internals, so replace them.
      message: fieldError.name === 'CastError' ? 'Invalid value' : fieldError.message,
    }));
    return new AppError(400, 'Some fields are missing or invalid', details);
  }
  if (err instanceof mongoose.Error.CastError) {
    return new AppError(400, 'Some fields are missing or invalid', [
      { field: err.path, message: 'Invalid value' },
    ]);
  }
  if (err.code === DUPLICATE_KEY) {
    return new AppError(409, 'This record already exists');
  }
  // Other bad requests that Express itself rejects, such as a malformed URL.
  if (err.status >= 400 && err.status < 500) {
    return new AppError(err.status, 'The request could not be read');
  }
  return null;
}

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (isDatabaseUnreachable(err)) {
    // Logged so the terminal shows the real cause; the client only learns the database is down.
    console.error(`Database unreachable: ${err.name}: ${err.message}`);
    return res.status(503).json({
      error: { message: "Can't reach the database right now. Please try again in a moment.", details: [] },
    });
  }

  const known = toAppError(err);
  if (!known) console.error(err);

  const { statusCode, message, details } =
    known || new AppError(500, 'Something went wrong. Please try again.');
  return res.status(statusCode).json({ error: { message, details } });
}

module.exports = { notFound, errorHandler };
