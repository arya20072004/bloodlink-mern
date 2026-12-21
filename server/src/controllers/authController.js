const bcrypt = require('bcrypt');
const { matchedData } = require('express-validator');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/token');
const { serializeUser } = require('../utils/serializers');
const { DUPLICATE_KEY } = require('../utils/constants');
const { User } = require('../models');

const BCRYPT_COST = 10;

async function register(req, res) {
  const { name, email, password, role } = matchedData(req, { locations: ['body'] });
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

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

  // The same message for both cases, so it doesn't reveal which emails have accounts.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'Incorrect email or password');
  }

  res.json({ token: signToken(user), user: serializeUser(user) });
}

function me(req, res) {
  res.json({ user: serializeUser(req.user) });
}

module.exports = { register, login, me };
