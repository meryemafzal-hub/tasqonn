// Small pure helpers about what counts as evidence (no database, so they can be unit-tested).

// Prisma filter: rejected files do not count as evidence. PENDING ones do, because the
// member has done their part and is waiting for the supervisor.
const COUNTED_EVIDENCE = { status: { not: "REJECTED" } };

function isCountedEvidence(evidence) {
  return evidence.status !== "REJECTED";
}

// A commit link must be an https link to ONE commit or ONE pull/merge request.
// Works for GitHub, GitLab and Bitbucket. Returns the cleaned link, or null if not valid.
// Extra parts ("?diff=split", "#comment", "/files") are dropped so the same commit always
// gives the same text, which is what the duplicate check compares.
const COMMIT_PATH =
  /^\/.+\/(?:(?:commit|commits)\/[0-9a-f]{7,40}|(?:pull|pull-requests|merge_requests)\/\d+)(?=\/|$)/i;

function cleanCommitLink(text) {
  let url;
  try {
    url = new URL(String(text || "").trim());
  } catch (err) {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const match = COMMIT_PATH.exec(url.pathname);
  return match ? `https://${url.host}${match[0]}` : null;
}

module.exports = { COUNTED_EVIDENCE, isCountedEvidence, cleanCommitLink };
