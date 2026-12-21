// An expected failure whose message is safe to show to the client.
class AppError extends Error {
  constructor(statusCode, message, details = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = AppError;
