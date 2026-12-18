// Which evidence files are accepted, decided from the file's first bytes ("magic numbers").
// The browser's file name and type are chosen by the uploader, so they cannot be trusted:
// an HTML file renamed to photo.png would otherwise be stored and later shown to a
// supervisor, where its script could steal their login. Pure functions, no I/O.

// Each kind: the bytes it starts with (at `offset`), and the type we serve it as.
const SIGNATURES = [
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/gif", bytes: [0x47, 0x49, 0x46, 0x38] }, // "GIF8"
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
  { mime: "video/webm", bytes: [0x1a, 0x45, 0xdf, 0xa3] },
  { mime: "video/mp4", bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }, // "ftyp" (MP4 and MOV)
];

// Word / Excel / PowerPoint files are ZIP archives, so the name tells them apart.
const OFFICE_TYPES = {
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const ZIP_START = [0x50, 0x4b, 0x03, 0x04]; // "PK.."

const ACCEPTED_DESCRIPTION = "PNG, JPEG, GIF, WEBP, PDF, MP4, MOV, WEBM, DOCX, XLSX or PPTX";

function startsWith(buffer, bytes, offset = 0) {
  if (!buffer || buffer.length < offset + bytes.length) return false;
  return bytes.every((byte, i) => buffer[offset + i] === byte);
}

// Returns the type to serve the file as, e.g. "image/png", or null when the file is not accepted.
function detectFileType(buffer, originalName = "") {
  for (const signature of SIGNATURES) {
    if (startsWith(buffer, signature.bytes, signature.offset)) return signature.mime;
  }
  // WEBP: "RIFF" at 0 and "WEBP" at 8.
  if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  if (startsWith(buffer, ZIP_START)) {
    const extension = (String(originalName).toLowerCase().match(/\.[a-z]+$/) || [""])[0];
    return OFFICE_TYPES[extension] || null;
  }
  return null;
}

// Only these types may be shown inside the browser; anything else is downloaded.
function canShowInline(mime) {
  return /^(image\/(png|jpeg|gif|webp)|application\/pdf|video\/(mp4|webm))$/.test(mime || "");
}

module.exports = { detectFileType, canShowInline, ACCEPTED_DESCRIPTION };
