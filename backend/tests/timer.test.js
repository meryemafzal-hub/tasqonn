const test = require("node:test");
const assert = require("node:assert");
const { timerToLog, splitHours } = require("../services/timer");
const { ruleDailyHours, ruleUnsupportedHours } = require("../services/rules");

const start = new Date("2026-03-10T09:00:00Z");
const after = (minutes) => new Date(start.getTime() + minutes * 60000);

test("a stopped timer becomes hours on the day it was started", () => {
  assert.deepStrictEqual(timerToLog(start, after(90)), { hours: 1.5, workDate: "2026-03-10" });
  assert.deepStrictEqual(timerToLog(start, after(20)), { hours: 0.33, workDate: "2026-03-10" });
  // Runs past midnight UTC: still logged on the start day.
  assert.strictEqual(timerToLog(start, after(16 * 60)).workDate, "2026-03-10");
});

test("under a minute is not logged, over 16 hours looks forgotten", () => {
  assert.strictEqual(timerToLog(start, after(0.5)).error, "TOO_SHORT");
  assert.strictEqual(timerToLog(start, after(16 * 60 + 1)).error, "TOO_LONG");
  assert.match(timerToLog(start, after(20 * 60)).message, /ran for 20h/);
});

test("hours are split into timed and typed in", () => {
  const logs = [
    { hours: 2, source: "TIMER" },
    { hours: 1.25, source: "MANUAL" },
    { hours: 3 }, // logs made before the timer existed have the default source
  ];
  assert.deepStrictEqual(splitHours(logs), { timerHours: 2, manualHours: 4.25 });
});

test("hour flags say how much was timed, without changing when they fire", () => {
  const day = ruleDailyHours({ memberName: "Hamza", workDate: "2026-03-10", hoursThatDay: 14, timerHours: 5 });
  assert.match(day.message, /\(5h timed, 9h typed in\)$/);
  assert.strictEqual(day.details.manualHours, 9);
  assert.strictEqual(ruleDailyHours({ memberName: "Hamza", workDate: "2026-03-10", hoursThatDay: 12, timerHours: 12 }), null);

  const base = { status: "DONE", hoursLogged: 6, evidenceCount: 0, pullRequestCount: 0 };
  assert.strictEqual(ruleUnsupportedHours(base).message, "6h logged, but there is no evidence and no linked pull request");
  assert.match(ruleUnsupportedHours({ ...base, timerHours: 6 }).message, /^6h logged \(6h timed, 0h typed in\)/);
});
