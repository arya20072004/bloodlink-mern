const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Runs the given express-validator rules, then rejects the request if any failed.
// Controllers read the checked values with matchedData(req).
function validate(rules) {
  return [
    ...rules,
    (req, res, next) => {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length === 0) return next();

      const details = errors.map(({ path, msg }) => ({ field: path, message: msg }));
      return next(new AppError(400, 'Some fields are missing or invalid', details));
    },
  ];
}

module.exports = validate;
