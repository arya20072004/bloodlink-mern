const express = require('express');
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const {
  parseRequest,
  createRequest,
  getMyRequests,
  getRequest,
  getMatches,
  respondToRequest,
  updateStatus,
} = require('../controllers/requestController');
const { RAW_TEXT_MAX_LENGTH, URGENCY_LEVELS } = require('../utils/constants');
const { parseZonedDateTime } = require('../utils/dates');
const { idRule, bloodGroupRule, areaRule } = require('../utils/rules');

const CLOSING_STATUSES = ['fulfilled', 'cancelled'];

const parseRules = [
  body('rawText')
    .isString()
    .withMessage('Describe what you need')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Describe what you need')
    .isLength({ max: RAW_TEXT_MAX_LENGTH })
    .withMessage(`Request text must be at most ${RAW_TEXT_MAX_LENGTH} characters`),
];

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
  body('neededBy')
    .optional({ values: 'null' })
    // Check before converting: an invalid date converts to null, which counts as "not given".
    .custom((value) => parseZonedDateTime(value) !== null)
    .withMessage('Needed by must be a date and time with a time zone')
    .bail()
    .customSanitizer(parseZonedDateTime)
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

router.post('/parse', hospitalOnly, validate(parseRules), parseRequest);
router.post('/', hospitalOnly, validate(createRules), createRequest);
router.get('/mine', hospitalOnly, getMyRequests); // Before /:id, which would also match it.
router.get('/:id', validate([idRule()]), getRequest);
router.get('/:id/matches', hospitalOnly, validate([idRule()]), getMatches);
router.post('/:id/respond', donorOnly, validate([idRule()]), respondToRequest);
router.patch('/:id/status', hospitalOnly, validate(statusRules), updateStatus);

module.exports = router;
