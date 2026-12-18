// Tests for the security fixes: rate limiting, evidence file types, IDs in URLs, sessions.
const test = require("node:test");
const assert = require("node:assert");
const { rateLimit } = require("../middleware/rateLimit");
const { isValidId } = require("../middleware/validateIds");
const { detectFileType, canShowInline } = require("../services/fileType");
const { tokenStillValid } = require("../services/session");

// A fake request/response pair, enough for the rate limiter.
function fakeRequest(url, email) {
  return {
    ip: "1.2.3.4",
    baseUrl: "/api/auth",
    path: url,
    route: { path: "/reset-password" }, // what Express sets for every spelling of the URL
    body: email ? { email } : {},
  };
}
function fakeResponse() {
  return { statusCode: 200, set() {}, status(code) { this.statusCode = code; return this; }, json() { return this; } };
}
function send(limiter, req) {
  const res = fakeResponse();
  let passed = false;
  limiter(req, res, () => { passed = true; });
  return passed;
}

test("rate limit: changing the URL's case or adding a slash does not reset the count", () => {
  const limiter = rateLimit({ windowMs: 60000, max: 3 });
  const spellings = ["/reset-password", "/Reset-Password", "/reset-password/"];
  spellings.forEach((url) => assert.strictEqual(send(limiter, fakeRequest(url)), true));
  assert.strictEqual(send(limiter, fakeRequest("/RESET-PASSWORD")), false);
});

test("rate limit: guesses for one email are counted even from different IPs", () => {
  const limiter = rateLimit({ windowMs: 60000, max: 2 });
  const fromIp = (ip) => ({ ...fakeRequest("/reset-password", "Victim@x.com"), ip });
  assert.strictEqual(send(limiter, fromIp("10.0.0.1")), true);
  assert.strictEqual(send(limiter, fromIp("10.0.0.2")), true);
  assert.strictEqual(send(limiter, { ...fromIp("10.0.0.3"), body: { email: "victim@x.com " } }), false);
});

test("evidence: real images, PDFs, videos and Office files are accepted", () => {
  assert.strictEqual(detectFileType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "image/png");
  assert.strictEqual(detectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.strictEqual(detectFileType(Buffer.from("%PDF-1.7\n")), "application/pdf");
  assert.strictEqual(detectFileType(Buffer.from("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.strictEqual(detectFileType(Buffer.from("\0\0\0\x18ftypmp42")), "video/mp4");
  assert.ok(detectFileType(Buffer.from("PK\x03\x04rest"), "report.DOCX").includes("wordprocessingml"));
});

test("evidence: HTML, SVG and other files are refused, whatever their name", () => {
  assert.strictEqual(detectFileType(Buffer.from("<html><script>alert(1)</script>"), "photo.png"), null);
  assert.strictEqual(detectFileType(Buffer.from("<svg onload=alert(1)>"), "shot.svg"), null);
  assert.strictEqual(detectFileType(Buffer.from("PK\x03\x04rest"), "archive.zip"), null);
  assert.strictEqual(detectFileType(Buffer.alloc(0)), null);
});

test("evidence: only images, PDFs and videos are shown in the browser", () => {
  assert.strictEqual(canShowInline("image/png"), true);
  assert.strictEqual(canShowInline("application/pdf"), true);
  assert.strictEqual(canShowInline("text/html"), false);
  assert.strictEqual(canShowInline(null), false);
});

test("IDs in URLs must be positive whole numbers that fit in a database INT", () => {
  ["1", "42", "2147483647"].forEach((id) => assert.strictEqual(isValidId(id), true, id));
  ["abc", "0", "-1", "1.5", "01", "", "2147483648", "1e3"].forEach((id) => assert.strictEqual(isValidId(id), false, id));
});

test("sessions: tokens issued before a password reset stop working", () => {
  const reset = new Date("2026-12-18T10:00:00.500Z");
  const resetSeconds = Math.floor(reset.getTime() / 1000);
  assert.strictEqual(tokenStillValid(resetSeconds - 60, reset), false); // older token
  assert.strictEqual(tokenStillValid(resetSeconds, reset), true); // the new login right after
  assert.strictEqual(tokenStillValid(resetSeconds - 60, null), true); // never reset
});
