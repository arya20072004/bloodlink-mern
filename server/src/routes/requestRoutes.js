const express = require('express');
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const {
  createRequest,
  getMyRequests,
  getRequest,
  getMatches,
  respondToRequest,
  updateStatus,
} = require('../controllers/requestController');
const { RAW_TEXT_MAX_LENGTH, URGENCY_LEVELS } = require('../utils/constants');
const { idRule, bloodGroupRule, areaRule } = require('../utils/rules');

const CLOSING_STATUSES = ['fulfilled', 'cancelled'];
const TIME_ZONE_SUFFIX = /(Z|[+-]\d{2}:\d{2})$/;

const createRules = [
  body('rawText')
    .optional()
    .isString()
    .withMessage('Request text must be text')
    .bail()
    .trim()
    .isLength({ max: RAW_TEXT_MAX_LENGTH })
    .withMessage(`Request text must be at most ${RAW_TEXT_MAX_LENGTH} characters`),
  bloodGroupRule(),
  body('units')
    .isInt({ min: 1 })
    .withMessage('Units must be a whole number of 1 or more')
    .toInt(),
  areaRule(),
  body('urgency')
    .isString()
    .withMessage('Urgency is required')
    .bail()
    .isIn(URGENCY_LEVELS)
    .withMessage(`Urgency must be one of: ${URGENCY_LEVELS.join(', ')}`),
  // The time zone is required, so the server's own zone never changes the meaning.
  body('neededBy')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Needed by must be a date and time with a time zone')
    .bail()
    .isISO8601({ strict: true })
    .matches(TIME_ZONE_SUFFIX)
    .withMessage('Needed by must be a date and time with a time zone')
    .bail()
    .customSanitizer((value) => new Date(value))
    .custom((date) => date > new Date())
    .withMessage('Needed by must be in the future'),
  body('parsedByAI')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('parsedByAI must be true or false'),
];

const statusRules = [
  idRule(),
  body('status')
    .isString()
    .withMessage('Status is required')
    .bail()
    .isIn(CLOSING_STATUSES)
    .withMessage(`Status must be one of: ${CLOSING_STATUSES.join(', ')}`),
];

const hospitalOnly = requireRole('hospital');
const donorOnly = requireRole('donor');

const router = express.Router();

router.use(auth);

router.post('/', hospitalOnly, validate(createRules), createRequest);
router.get('/mine', hospitalOnly, getMyRequests); // Before /:id, which would also match it.
router.get('/:id', validate([idRule()]), getRequest);
router.get('/:id/matches', hospitalOnly, validate([idRule()]), getMatches);
router.post('/:id/respond', donorOnly, validate([idRule()]), respondToRequest);
router.patch('/:id/status', hospitalOnly, validate(statusRules), updateStatus);

module.exports = router;
