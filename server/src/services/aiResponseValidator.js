const { AREA_MAX_LENGTH, BLOOD_GROUPS, URGENCY_LEVELS } = require('../utils/constants');
const { parseZonedDateTime } = require('../utils/dates');

const isValid = {
  bloodGroup: (value) => BLOOD_GROUPS.includes(value),
  units: (value) => Number.isInteger(value) && value >= 1,
  area: (value) =>
    typeof value === 'string' && value.trim() !== '' && value.trim().length <= AREA_MAX_LENGTH,
  urgency: (value) => URGENCY_LEVELS.includes(value),
  neededBy: (value, now) => {
    const date = parseZonedDateTime(value);
    return date !== null && date > now;
  },
};

const FIELDS = Object.keys(isValid);

// Deadlines like "by 6pm" or "tonight" are easy to get wrong (a time already past, a missing
// time zone) even when everything else is right, so a bad one is just left for the hospital to fill in.
const DROPPABLE = new Set(['neededBy']);

const emptyDraft = () => Object.fromEntries(FIELDS.map((field) => [field, null]));

// Checks the AI's reply without trusting it. Returns a clean draft, or null if the reply is
// unusable. A detail the text did not mention is null. A bad deadline is dropped; any other
// wrong value rejects everything, because the rest of that reply can't be relied on either.
function validateAiDraft(reply, now = new Date()) {
  if (reply === null || typeof reply !== 'object' || Array.isArray(reply)) return null;

  const draft = emptyDraft();
  for (const field of FIELDS) {
    const value = reply[field] ?? null;
    if (value !== null && !isValid[field](value, now)) {
      if (DROPPABLE.has(field)) continue;
      return null;
    }
    draft[field] = value;
  }
  if (FIELDS.every((field) => draft[field] === null)) return null;

  if (draft.area !== null) draft.area = draft.area.trim();
  if (draft.neededBy !== null) draft.neededBy = new Date(draft.neededBy).toISOString();
  return draft;
}

module.exports = { validateAiDraft, emptyDraft };
