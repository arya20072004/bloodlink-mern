const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000; // India has no daylight saving time.

// Calendar dates, such as a donation date, are stored as midnight UTC on that date.
function startOfUtcDay(date) {
  return new Date(Math.floor(date.getTime() / DAY_MS) * DAY_MS);
}

// Today's calendar date in India, in the same form.
function todayInIndia(now = new Date()) {
  return startOfUtcDay(new Date(now.getTime() + INDIA_OFFSET_MS));
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function daysBetween(from, to) {
  return (startOfUtcDay(to) - startOfUtcDay(from)) / DAY_MS;
}

// The current time in India, written like 2026-12-31T18:30:00+05:30.
function nowInIndia(now = new Date()) {
  return `${new Date(now.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 19)}+05:30`;
}

const ZONED_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

// Reads an ISO date and time. Returns null if it is invalid or has no time zone, because
// without one the server's own zone would change its meaning.
function parseZonedDateTime(value) {
  const parts = typeof value === 'string' && ZONED_DATE_TIME.exec(value);
  if (!parts) return null;

  // JavaScript turns 30 February into 2 March, so check that the day exists.
  const [year, month, day] = parts.slice(1, 4).map(Number);
  if (new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

module.exports = { todayInIndia, addDays, daysBetween, nowInIndia, parseZonedDateTime };
