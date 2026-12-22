const { matchedData } = require('express-validator');
const AppError = require('../utils/AppError');
const { hashPassword, checkPasswordOrDummy } = require('../utils/password');
const { signToken } = require('../utils/token');
const { serializeUser } = require('../utils/serializers');
const { DUPLICATE_KEY } = require('../utils/constants');
const { User } = require('../models');

async function register(req, res) {
  const { name, email, password, role } = matchedData(req, { locations: ['body'] });
  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await User.create({ name, email, passwordHash, role });
  } catch (err) {
    // Rely on the unique index: checking first would let two simultaneous sign-ups through.
    if (err.code === DUPLICATE_KEY) {
      throw new AppError(409, 'An account with this email already exists');
    }
    throw err;
  }

  res.status(201).json({ token: signToken(user), user: serializeUser(user) });
}

async function login(req, res) {
  const { email, password } = matchedData(req, { locations: ['body'] });
  const user = await User.findOne({ email }).select('+passwordHash');

  // The same message and the same bcrypt work for both cases, so neither the reply nor its timing
  // reveals which emails have accounts.
  if (!(await checkPasswordOrDummy(password, user?.passwordHash))) {
    throw new AppError(401, 'Incorrect email or password');
  }

  res.json({ token: signToken(user), user: serializeUser(user) });
}

function me(req, res) {
  res.json({ user: serializeUser(req.user) });
}

module.exports = { register, login, me };
