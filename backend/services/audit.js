// Tamper-evident audit log (a simple hash chain).
//
// Each entry's hash = SHA-256( previous entry's hash + this entry's content ).
// If someone edits or deletes an old row, its hash no longer matches and every
// later row fails verification too. The first row chains from GENESIS_HASH.
const crypto = require("crypto");

const GENESIS_HASH = "0".repeat(64);

// Pure function: the content that gets hashed, in a fixed key order.
function computeEntryHash(prevHash, entry) {
  const content = JSON.stringify([
    entry.actorId ?? null,
    entry.action,
    entry.entity,
    entry.entityId ?? null,
    entry.payload,
    new Date(entry.createdAt).toISOString(),
  ]);
  return crypto.createHash("sha256").update(prevHash + "|" + content).digest("hex");
}

// Pure function: walk the rows in id order and report the first broken one.
// Returns { valid: true } or { valid: false, brokenAtId, reason }.
function verifyEntries(entries) {
  let prev = GENESIS_HASH;
  for (const e of entries) {
    if (e.prevHash !== prev) {
      return { valid: false, brokenAtId: e.id, reason: "prevHash does not match the previous row" };
    }
    if (computeEntryHash(prev, e) !== e.hash) {
      return { valid: false, brokenAtId: e.id, reason: "row content does not match its hash" };
    }
    prev = e.hash;
  }
  return { valid: true, checked: entries.length };
}

// ---- Database wrappers (prisma is loaded lazily so the pure functions can be unit-tested) ----

// Appends are queued one after another so two requests never read the same "last hash".
let queue = Promise.resolve();

function appendAudit({ actorId = null, action, entity, entityId = null, payload = {} }) {
  const job = queue.then(async () => {
    const prisma = require("../prisma/client");
    const last = await prisma.auditLog.findFirst({ orderBy: { id: "desc" } });
    const prevHash = last ? last.hash : GENESIS_HASH;
    const entry = {
      actorId,
      action,
      entity,
      entityId,
      payload: JSON.stringify(payload),
      createdAt: new Date(),
    };
    return prisma.auditLog.create({
      data: { ...entry, prevHash, hash: computeEntryHash(prevHash, entry) },
    });
  });
  // Keep the queue alive even if one append fails, and never let auditing break a request.
  queue = job.catch(() => {});
  return job.catch((err) => console.error("audit append failed:", err.message));
}

async function verifyAuditChain() {
  const prisma = require("../prisma/client");
  const entries = await prisma.auditLog.findMany({ orderBy: { id: "asc" } });
  return verifyEntries(entries);
}

module.exports = { GENESIS_HASH, computeEntryHash, verifyEntries, appendAudit, verifyAuditChain };
