const { body, param, matchedData } = require('express-validator');
const { AREA_MAX_LENGTH, BLOOD_GROUPS } = require('./constants');

// Validation rules shared by the donor and request routes.

const idRule = () => param('id').isMongoId().withMessage('Invalid id');

const bloodGroupRule = () =>
  body('bloodGroup')
    .isString()
    .withMessage('Blood group is required')
    .bail()
    .isIn(BLOOD_GROUPS)
    .withMessage(`Blood group must be one of: ${BLOOD_GROUPS.join(', ')}`);

const areaRule = () =>
  body('area')
    .isString()
    .withMessage('Area is required')
    .bail()
    .trim()
    .isLength({ min: 1, max: AREA_MAX_LENGTH })
    .withMessage(`Area must be 1 to ${AREA_MAX_LENGTH} characters`);

// The checked body fields that were actually sent. Keeps null, which clears a value.
function checkedBody(req) {
  const data = matchedData(req, { locations: ['body'], includeOptionals: true });
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

module.exports = { idRule, bloodGroupRule, areaRule, checkedBody };
