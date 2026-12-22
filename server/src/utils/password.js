const bcrypt = require('bcrypt');

const BCRYPT_COST = 10;

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_COST);

const checkPassword = (password, hash) => bcrypt.compare(password, hash);

// A hash of a random value nobody knows, made once at startup. Checking a password against it when
// no account exists makes a failed login take as long as a wrong password, so timing doesn't reveal
// which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync(require('crypto').randomBytes(16).toString('hex'), BCRYPT_COST);

async function checkPasswordOrDummy(password, hash) {
  if (hash) return checkPassword(password, hash);
  await checkPassword(password, DUMMY_HASH);
  return false;
}

module.exports = { hashPassword, checkPassword, checkPasswordOrDummy };
