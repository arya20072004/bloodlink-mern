const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const ALGORITHM = 'HS256';

function signToken(user) {
  return jwt.sign({}, env.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: env.jwtExpiresIn,
    algorithm: ALGORITHM,
  });
}

// Returns the user id, or throws if the token is invalid or expired.
function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] }).sub;
}

module.exports = { signToken, verifyToken };
