const ROLES = Object.freeze(['donor', 'hospital']);

const BLOOD_GROUPS = Object.freeze(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

const URGENCY_LEVELS = Object.freeze(['low', 'medium', 'high', 'critical']);

const REQUEST_STATUSES = Object.freeze(['open', 'fulfilled', 'cancelled']);

const PHONE_PATTERN = /^\d{10}$/;

const AREA_MAX_LENGTH = 100;

const RAW_TEXT_MAX_LENGTH = 1000;

const DUPLICATE_KEY = 11000; // MongoDB's code for breaking a unique index.

module.exports = {
  ROLES,
  BLOOD_GROUPS,
  URGENCY_LEVELS,
  REQUEST_STATUSES,
  PHONE_PATTERN,
  AREA_MAX_LENGTH,
  RAW_TEXT_MAX_LENGTH,
  DUPLICATE_KEY,
};
