const test = require("node:test");
const assert = require("node:assert");
const {
  dHashFromGrid,
  hammingDistance,
  isNearDuplicate,
  readExifDate,
  evaluateEvidenceTime,
} = require("../services/evidenceAnalysis");

// A 9x8 test picture: a smooth left-to-right gradient, optionally with noise.
function gradient(noise = 0, seed = 1) {
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 2 * noise;
  return Array.from({ length: 8 }, (_, y) =>
    Array.from({ length: 9 }, (_, x) => Math.max(0, Math.min(255, x * 25 + y * 3 + rand())))
  );
}

test("dHash is 16 hex chars and stable", () => {
  const h = dHashFromGrid(gradient());
  assert.match(h, /^[0-9a-f]{16}$/);
  assert.strictEqual(h, dHashFromGrid(gradient()));
});

test("hamming distance counts differing bits", () => {
  assert.strictEqual(hammingDistance("0000000000000000", "0000000000000000"), 0);
  assert.strictEqual(hammingDistance("0000000000000000", "ffffffffffffffff"), 64);
  assert.strictEqual(hammingDistance("0000000000000001", "0000000000000003"), 1);
});

test("a lightly re-compressed copy is a near duplicate, a different picture is not", () => {
  const original = dHashFromGrid(gradient());
  const recompressed = dHashFromGrid(gradient(4, 7)); // small pixel noise, like a re-save
  assert.ok(isNearDuplicate(original, recompressed));

  const different = dHashFromGrid(gradient().map((row) => [...row].reverse())); // mirrored
  assert.ok(!isNearDuplicate(original, different));
});

// ---- build a tiny JPEG with an EXIF DateTimeOriginal ----
function jpegWithExif(dateText) {
  const str = Buffer.from(dateText + "\0", "latin1"); // 20 bytes
  const tiff = Buffer.alloc(8 + 2 + 12 + 4 + 2 + 12 + 4 + str.length);
  tiff.write("II", 0, "latin1");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4); // IFD0 at offset 8
  // IFD0: one entry -> pointer to Exif sub-IFD at offset 26
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x8769, 10);
  tiff.writeUInt16LE(4, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt32LE(26, 18);
  tiff.writeUInt32LE(0, 22); // next IFD
  // Exif IFD at 26: one entry -> DateTimeOriginal string at offset 44
  tiff.writeUInt16LE(1, 26);
  tiff.writeUInt16LE(0x9003, 28);
  tiff.writeUInt16LE(2, 30);
  tiff.writeUInt32LE(str.length, 32);
  tiff.writeUInt32LE(44, 36);
  tiff.writeUInt32LE(0, 40);
  str.copy(tiff, 44);

  const app1Body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt8(0xff, 0);
  app1.writeUInt8(0xe1, 1);
  app1.writeUInt16BE(app1Body.length + 2, 2);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, app1Body, Buffer.from([0xff, 0xd9])]);
}

test("EXIF date taken is read from a JPEG", () => {
  const date = readExifDate(jpegWithExif("2026:03:05 14:30:00"));
  assert.strictEqual(date.toISOString(), "2026-03-05T14:30:00.000Z");
});

test("files without EXIF return null instead of crashing", () => {
  assert.strictEqual(readExifDate(Buffer.from("not a jpeg")), null);
  assert.strictEqual(readExifDate(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), null);
  assert.strictEqual(readExifDate(Buffer.alloc(0)), null);
});

test("a photo older than the task is flagged, a recent one is not", () => {
  const taskCreatedAt = new Date("2026-03-10T09:00:00Z");
  const old = evaluateEvidenceTime({ exifTakenAt: new Date("2026-03-01T09:00:00Z"), taskCreatedAt });
  assert.strictEqual(old.type, "EVIDENCE_PREDATES_TASK");
  const ok = evaluateEvidenceTime({ exifTakenAt: new Date("2026-03-09T20:00:00Z"), taskCreatedAt });
  assert.strictEqual(ok, null);
  assert.strictEqual(evaluateEvidenceTime({ exifTakenAt: null, taskCreatedAt }), null);
});
