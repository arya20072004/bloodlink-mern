const AppError = require('../utils/AppError');

// Use after auth, which sets req.user.
function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return next(new AppError(403, `Only a ${role} account can do this`));
    }
    return next();
  };
}

module.exports = requireRole;
