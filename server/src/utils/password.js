const bcrypt = require('bcrypt');

const BCRYPT_COST = 10;

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_COST);

const checkPassword = (password, hash) => bcrypt.compare(password, hash);

module.exports = { hashPassword, checkPassword };
