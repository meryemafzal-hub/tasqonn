const test = require("node:test");
const assert = require("node:assert");
const { ruleDailyHours, ruleUnsupportedHours } = require("../services/rules");
const { cleanWorkDate } = require("../services/workDate");

const day = (hoursThatDay) => ruleDailyHours({ memberName: "Hamza", workDate: "2026-03-10", hoursThatDay });

test("daily hours: 12h is fine, more is flagged, more than 16h is worse", () => {
  assert.strictEqual(day(8), null);
  assert.strictEqual(day(12), null);
  assert.strictEqual(day(12.5).severity, "MEDIUM");
  assert.strictEqual(day(16).score, 55);
  assert.strictEqual(day(17).score, 80);
  assert.match(day(17).message, /Hamza logged 17h for 2026-03-10/);
});

test("unsupported hours: needs a finished task, 4h or more, and nothing to show", () => {
  const base = { status: "DONE", hoursLogged: 6, evidenceCount: 0, pullRequestCount: 0 };
  assert.strictEqual(ruleUnsupportedHours(base).type, "UNSUPPORTED_HOURS");
  assert.strictEqual(ruleUnsupportedHours({ ...base, hoursLogged: 4 }).score, 45);
  assert.strictEqual(ruleUnsupportedHours({ ...base, hoursLogged: 3.75 }), null);
  assert.strictEqual(ruleUnsupportedHours({ ...base, status: "IN_REVIEW" }), null);
  assert.strictEqual(ruleUnsupportedHours({ ...base, evidenceCount: 1 }), null);
  assert.strictEqual(ruleUnsupportedHours({ ...base, pullRequestCount: 1 }), null);
});

test("work date: real days up to today are accepted, everything else is refused", () => {
  const now = new Date("2026-03-10T20:00:00Z");
  assert.strictEqual(cleanWorkDate("2026-03-10", now), "2026-03-10");
  assert.strictEqual(cleanWorkDate("2026-03-11", now), "2026-03-11"); // already today in Karachi
  for (const bad of ["2026-03-12", "2026-02-31", "10-03-2026", "", null, 5, "2026-13-01"]) {
    assert.strictEqual(cleanWorkDate(bad, now), null, String(bad));
  }
});
