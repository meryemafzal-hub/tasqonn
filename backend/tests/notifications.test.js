const test = require("node:test");
const assert = require("node:assert");
const { pickRecipients, isDueSoon } = require("../services/notifications");

test("recipients: each person once, never the person who acted, never empty values", () => {
  assert.deepStrictEqual(pickRecipients([3, 4, 3, null, undefined], 4), [3]);
  assert.deepStrictEqual(pickRecipients([4], 4), []);
  assert.deepStrictEqual(pickRecipients([1, 2]), [1, 2]);
});

test("due soon: today and the next 24 hours, not earlier or later", () => {
  const now = new Date("2026-03-10T09:00:00Z");
  assert.strictEqual(isDueSoon("2026-03-10T00:00:00Z", now), true); // due today
  assert.strictEqual(isDueSoon("2026-03-11T00:00:00Z", now), true); // due tomorrow
  assert.strictEqual(isDueSoon("2026-03-12T00:00:00Z", now), false);
  assert.strictEqual(isDueSoon("2026-03-09T00:00:00Z", now), false); // already overdue
  assert.strictEqual(isDueSoon(null, now), false);
});
