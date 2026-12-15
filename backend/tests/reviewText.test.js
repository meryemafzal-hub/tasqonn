const test = require("node:test");
const assert = require("node:assert");
const { cleanExplanation } = require("../services/reviewText");

test("a real explanation is accepted and trimmed", () => {
  assert.strictEqual(cleanExplanation("  Screenshot is cropped  "), "Screenshot is cropped");
  assert.strictEqual(cleanExplanation("a".repeat(500)).length, 500);
});

test("missing, blank, too short and too long texts are refused", () => {
  for (const bad of [undefined, null, 12345678, {}, "", "        ", "no", "a".repeat(501)]) {
    assert.strictEqual(cleanExplanation(bad), null);
  }
});
