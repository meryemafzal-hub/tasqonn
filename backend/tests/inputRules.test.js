// Tests for the input checks (services/inputRules.js), the global rate limit and the API's
// security headers.
const test = require("node:test");
const assert = require("node:assert");
const { cleanText, isValidEmail, isValidPassword, cleanDate, csvSafe } = require("../services/inputRules");
const { rateLimit } = require("../middleware/rateLimit");
const { securityHeaders } = require("../middleware/securityHeaders");

test("text: trimmed, optional fields may be empty, required ones may not", () => {
  assert.deepStrictEqual(cleanText("  Web Team ", { field: "name", max: 100, required: true }), { value: "Web Team" });
  assert.deepStrictEqual(cleanText("", { field: "description", max: 10 }), { value: null });
  assert.deepStrictEqual(cleanText(undefined, { field: "description", max: 10 }), { value: null });
  assert.ok(cleanText("   ", { field: "name", max: 100, required: true }).error);
  assert.ok(cleanText(undefined, { field: "name", max: 100, required: true }).error);
});

test("text: objects, arrays and numbers are refused, and so is text that is too long", () => {
  assert.ok(cleanText({ contains: "a" }, { field: "name", max: 100 }).error);
  assert.ok(cleanText(["a"], { field: "name", max: 100 }).error);
  assert.ok(cleanText(42, { field: "name", max: 100 }).error);
  assert.ok(cleanText("x".repeat(101), { field: "name", max: 100 }).error);
  assert.deepStrictEqual(cleanText("x".repeat(100), { field: "name", max: 100 }), { value: "x".repeat(100) });
});

test("email: one plain address only", () => {
  assert.strictEqual(isValidEmail("ali@tasqon.com"), true);
  assert.strictEqual(isValidEmail("victim@x.com,attacker@y.com"), false);
  assert.strictEqual(isValidEmail("victim@x.com attacker@y.com"), false);
  assert.strictEqual(isValidEmail("a@x.com\nBcc: b@y.com"), false);
  assert.strictEqual(isValidEmail("no-at-sign"), false);
  assert.strictEqual(isValidEmail({ email: "a@x.com" }), false);
  assert.strictEqual(isValidEmail(`${"a".repeat(250)}@x.com`), false);
});

test("password: 8 characters at least, 72 bytes at most (bcrypt's limit)", () => {
  assert.strictEqual(isValidPassword("short12"), false);
  assert.strictEqual(isValidPassword("password123"), true);
  assert.strictEqual(isValidPassword("a".repeat(72)), true);
  assert.strictEqual(isValidPassword("a".repeat(73)), false);
  assert.strictEqual(isValidPassword("é".repeat(40)), false); // 80 bytes
  assert.strictEqual(isValidPassword(["password123"]), false);
});

test("dates: empty means no date, nonsense is refused", () => {
  assert.deepStrictEqual(cleanDate("", "dueDate"), { value: null });
  assert.strictEqual(cleanDate("2026-12-31", "dueDate").value.toISOString().slice(0, 10), "2026-12-31");
  assert.ok(cleanDate("not a date", "dueDate").error);
  assert.ok(cleanDate({ gt: "2020" }, "dueDate").error);
});

test("csv: cells that a spreadsheet would run as a formula become plain text", () => {
  assert.strictEqual(csvSafe('=HYPERLINK("http://evil","x")'), `'=HYPERLINK("http://evil","x")`);
  assert.strictEqual(csvSafe("+1+1"), "'+1+1");
  assert.strictEqual(csvSafe("-2"), "'-2");
  assert.strictEqual(csvSafe("@SUM(A1)"), "'@SUM(A1)");
  assert.strictEqual(csvSafe("Fix login bug"), "Fix login bug");
  assert.strictEqual(csvSafe(12), 12); // numbers stay numbers
});

test("global rate limit: every route of one IP shares the count", () => {
  const limiter = rateLimit({ windowMs: 60000, max: 2, perRoute: false, byEmail: false });
  const req = (path) => ({ ip: "9.9.9.9", baseUrl: "/api", path, body: { email: "a@x.com" } });
  const res = { set() {}, status() { return this; }, json() { return this; } };
  let passed = 0;
  ["/tasks", "/teams", "/projects"].forEach((p) => limiter(req(p), res, () => passed++));
  assert.strictEqual(passed, 2);
});

test("security headers: the API forbids framing, sniffing and running its responses", () => {
  const headers = {};
  securityHeaders({}, { set(h) { Object.assign(headers, h); } }, () => {});
  assert.match(headers["Content-Security-Policy"], /default-src 'none'/);
  assert.match(headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.strictEqual(headers["X-Content-Type-Options"], "nosniff");
  assert.strictEqual(headers["X-Frame-Options"], "DENY");
});
