const express = require('express');
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const {
  getMyProfile,
  saveMyProfile,
  getMyMatchingRequests,
} = require('../controllers/donorController');
const { PHONE_PATTERN } = require('../utils/constants');
const { todayInIndia } = require('../utils/dates');
const { bloodGroupRule, areaRule } = require('../utils/rules');

const profileRules = [
  bloodGroupRule(),
  areaRule(),
  body('phone')
    .isString()
    .withMessage('Phone is required')
    .bail()
    .trim()
    .matches(PHONE_PATTERN)
    .withMessage('Phone must be a 10-digit number'),
  body('city')
    .optional()
    .isString()
    .withMessage('City must be text')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('City must be at most 100 characters'),
  // null clears the date, for a donor who has never donated.
  body('lastDonationDate')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Last donation date must look like 2026-12-31')
    .bail()
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Last donation date must look like 2026-12-31')
    .bail()
    .customSanitizer((value) => new Date(value))
    .custom((date) => date <= todayInIndia())
    .withMessage('Last donation date cannot be in the future'),
  body('available')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Available must be true or false'),
];

const router = express.Router();

router.use(auth, requireRole('donor'));

router.get('/me', getMyProfile);
router.put('/me', validate(profileRules), saveMyProfile);
router.get('/me/requests', getMyMatchingRequests);

module.exports = router;
