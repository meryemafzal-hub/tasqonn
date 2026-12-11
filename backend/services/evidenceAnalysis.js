// Image-evidence analysis: perceptual hash (dHash) and EXIF "date taken".
//
// Why not just SHA-256? Re-saving, resizing or cropping a screenshot changes every
// byte, so the SHA-256 changes and a copied screenshot looks "new". A perceptual hash
// describes what the picture LOOKS like, so near-identical pictures get near-identical hashes.
//
// Everything here is pure JavaScript with no database, so it can be unit-tested.
// Only decoding a PNG/JPEG into pixels needs a library (see decodeToGrayGrid).

// ------------------------------------------------------------------ dHash

// dHash ("difference hash"): shrink the image to 9x8 grey pixels, then for every row
// write a 1 bit if a pixel is darker than its right-hand neighbour, else 0.
// 8 rows x 8 comparisons = 64 bits, returned as 16 hex characters.
// `grid` is an array of 8 rows, each with 9 grey values (0-255).
function dHashFromGrid(grid) {
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += grid[y][x] < grid[y][x + 1] ? "1" : "0";
    }
  }
  return BigInt("0b" + bits).toString(16).padStart(16, "0");
}

// Number of differing bits between two hashes (0 = identical picture).
function hammingDistance(hexA, hexB) {
  let diff = BigInt("0x" + hexA) ^ BigInt("0x" + hexB);
  let count = 0;
  while (diff > 0n) {
    count += Number(diff & 1n);
    diff >>= 1n;
  }
  return count;
}

// Hashes this close (out of 64 bits) are treated as "the same picture".
const NEAR_DUPLICATE_MAX_DISTANCE = 6;

function isNearDuplicate(hexA, hexB, maxDistance = NEAR_DUPLICATE_MAX_DISTANCE) {
  return hammingDistance(hexA, hexB) <= maxDistance;
}

// Decode image bytes into the 9x8 grey grid. Needs the optional "jimp" package.
// If it is not installed this returns null and the perceptual check is simply skipped
// (the SHA-256 exact-duplicate check still runs).
async function decodeToGrayGrid(buffer) {
  let Jimp;
  try {
    ({ Jimp } = require("jimp"));
  } catch (err) {
    return null;
  }
  try {
    const img = await Jimp.read(buffer);
    img.greyscale().resize({ w: 9, h: 8 });
    const { data } = img.bitmap; // RGBA bytes; after greyscale R=G=B
    const grid = [];
    for (let y = 0; y < 8; y++) {
      const row = [];
      for (let x = 0; x < 9; x++) row.push(data[(y * 9 + x) * 4]);
      grid.push(row);
    }
    return grid;
  } catch (err) {
    return null; // not a decodable image
  }
}

async function perceptualHash(buffer) {
  const grid = await decodeToGrayGrid(buffer);
  return grid ? dHashFromGrid(grid) : null;
}

// ------------------------------------------------------------------ EXIF

// Read the "date taken" from a JPEG's EXIF block. Returns a Date or null.
// Layout: JPEG segments -> APP1 "Exif" -> TIFF header -> IFD0 -> ExifIFD -> tag 0x9003.
function readExifDate(buffer) {
  if (!buffer || buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;

  // Find the APP1 segment that starts with "Exif\0\0".
  let pos = 2;
  let tiff = -1;
  while (pos + 4 < buffer.length && buffer[pos] === 0xff) {
    const marker = buffer[pos + 1];
    const size = buffer.readUInt16BE(pos + 2);
    if (marker === 0xe1 && buffer.toString("latin1", pos + 4, pos + 10) === "Exif\0\0") {
      tiff = pos + 10;
      break;
    }
    pos += 2 + size;
  }
  if (tiff < 0) return null;

  const little = buffer.toString("latin1", tiff, tiff + 2) === "II";
  const u16 = (o) => (little ? buffer.readUInt16LE(o) : buffer.readUInt16BE(o));
  const u32 = (o) => (little ? buffer.readUInt32LE(o) : buffer.readUInt32BE(o));

  // Search one IFD for a tag; returns the entry offset or -1.
  function findTag(ifdOffset, wanted) {
    const start = tiff + ifdOffset;
    if (start + 2 > buffer.length) return -1;
    const count = u16(start);
    for (let i = 0; i < count; i++) {
      const entry = start + 2 + i * 12;
      if (entry + 12 > buffer.length) return -1;
      if (u16(entry) === wanted) return entry;
    }
    return -1;
  }

  // Read an ASCII tag value ("YYYY:MM:DD HH:MM:SS") stored at the entry.
  function readAscii(entry) {
    const length = u32(entry + 4);
    const valueOffset = tiff + u32(entry + 8); // > 4 bytes, so the value lives elsewhere
    if (valueOffset + length > buffer.length) return null;
    return buffer.toString("latin1", valueOffset, valueOffset + length - 1);
  }

  const ifd0 = u32(tiff + 4);
  let text = null;

  const exifPointer = findTag(ifd0, 0x8769); // pointer to the Exif sub-IFD
  if (exifPointer >= 0) {
    const original = findTag(u32(exifPointer + 8), 0x9003); // DateTimeOriginal
    if (original >= 0) text = readAscii(original);
  }
  if (!text) {
    const modified = findTag(ifd0, 0x0132); // DateTime (fallback)
    if (modified >= 0) text = readAscii(modified);
  }
  if (!text) return null;

  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(text);
  if (!m) return null;
  // EXIF has no time zone; treat it as UTC. The 1-day tolerance below absorbs the difference.
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
}

// ------------------------------------------------------------------ rules

const DAY_MS = 24 * 60 * 60 * 1000;

// A photo taken more than a day BEFORE the task existed cannot be proof of work on it.
// Returns a finding like the GitHub rules do, or null.
function evaluateEvidenceTime({ exifTakenAt, taskCreatedAt }) {
  if (!exifTakenAt) return null;
  const takenMs = new Date(exifTakenAt).getTime();
  const createdMs = new Date(taskCreatedAt).getTime();
  if (takenMs >= createdMs - DAY_MS) return null;

  const daysEarlier = Math.round((createdMs - takenMs) / DAY_MS);
  return {
    type: "EVIDENCE_PREDATES_TASK",
    severity: "MEDIUM",
    score: 55,
    message: `Image was taken ${daysEarlier} day(s) before the task was created (EXIF date ${new Date(takenMs).toISOString().slice(0, 10)})`,
    details: { exifTakenAt: new Date(takenMs).toISOString(), taskCreatedAt: new Date(createdMs).toISOString() },
  };
}

module.exports = {
  dHashFromGrid,
  hammingDistance,
  isNearDuplicate,
  NEAR_DUPLICATE_MAX_DISTANCE,
  perceptualHash,
  readExifDate,
  evaluateEvidenceTime,
};
