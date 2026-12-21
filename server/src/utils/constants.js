const ROLES = Object.freeze(['donor', 'hospital']);

const BLOOD_GROUPS = Object.freeze(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

const URGENCY_LEVELS = Object.freeze(['low', 'medium', 'high', 'critical']);

const REQUEST_STATUSES = Object.freeze(['open', 'fulfilled', 'cancelled']);

const PHONE_PATTERN = /^\d{10}$/;

module.exports = { ROLES, BLOOD_GROUPS, URGENCY_LEVELS, REQUEST_STATUSES, PHONE_PATTERN };
