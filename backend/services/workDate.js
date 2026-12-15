// The day a time log is about, kept as plain "YYYY-MM-DD" text so that time zones can
// never move it to another day. Pure functions, so they can be unit-tested.
const DAY_MS = 24 * 60 * 60 * 1000;

function toDateText(date) {
  return new Date(date).toISOString().slice(0, 10);
}

// Returns the date if it is real and not in the future, otherwise null.
// Tomorrow (in UTC) is allowed because it can already be "today" east of London.
function cleanWorkDate(text, now = new Date()) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || toDateText(date) !== text) return null; // e.g. 2026-02-31
  return text <= toDateText(now.getTime() + DAY_MS) ? text : null;
}

module.exports = { cleanWorkDate, toDateText };
