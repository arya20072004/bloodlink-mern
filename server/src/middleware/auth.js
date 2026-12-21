const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');
const { User } = require('../models');

function readBearerToken(req) {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  return scheme.toLowerCase() === 'bearer' && token ? token : null;
}

// Requires a valid token and puts the signed-in user on req.user.
async function auth(req, res, next) {
  const token = readBearerToken(req);
  if (!token) throw new AppError(401, 'Please log in to continue');

  let userId;
  try {
    userId = verifyToken(token);
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired. Please log in again.');
  }

  // Loaded on every request, so a deleted account loses access immediately.
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'This account no longer exists');

  req.user = user;
  next();
}

module.exports = auth;
