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

module.exports = { todayInIndia, addDays, daysBetween };
