// Daily totals for the small dashboard charts. Pure function, so it can be unit-tested.
const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_DAYS = 7;

// Start of the trend window: exactly 7 x 24 hours ago.
function trendStart(now = new Date()) {
  return new Date(now.getTime() - TREND_DAYS * DAY_MS);
}

// events: [{ at: Date, value?: number }] -> 7 totals, oldest first.
// The last number covers the most recent 24 hours. `value` defaults to 1 (count the event).
function dailyTotals(events, now = new Date()) {
  const totals = new Array(TREND_DAYS).fill(0);
  for (const { at, value = 1 } of events) {
    const daysAgo = Math.floor((now - new Date(at)) / DAY_MS);
    if (daysAgo >= 0 && daysAgo < TREND_DAYS) totals[TREND_DAYS - 1 - daysAgo] += value;
  }
  return totals;
}

module.exports = { dailyTotals, trendStart };
