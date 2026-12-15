const test = require("node:test");
const assert = require("node:assert");
const { dailyTotals, trendStart } = require("../services/trends");

const now = new Date("2026-03-10T12:00:00Z");
const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000);

test("events are counted per day, oldest first", () => {
  const events = [{ at: hoursAgo(1) }, { at: hoursAgo(23) }, { at: hoursAgo(25) }, { at: hoursAgo(6 * 24 + 1) }];
  assert.deepStrictEqual(dailyTotals(events, now), [1, 0, 0, 0, 0, 1, 2]);
});

test("events outside the last 7 days are ignored, no events gives zeros", () => {
  assert.deepStrictEqual(dailyTotals([{ at: hoursAgo(8 * 24) }, { at: hoursAgo(-5) }], now), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepStrictEqual(dailyTotals([], now), [0, 0, 0, 0, 0, 0, 0]);
});

test("values such as hours are added up", () => {
  const totals = dailyTotals([{ at: hoursAgo(2), value: 1.5 }, { at: hoursAgo(3), value: 2 }], now);
  assert.strictEqual(totals[6], 3.5);
  assert.strictEqual(trendStart(now).toISOString(), "2026-03-03T12:00:00.000Z");
});
