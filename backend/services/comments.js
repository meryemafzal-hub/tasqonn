// Task comments: pure helpers (no Prisma, no I/O) so they can be unit-tested.
const { pickRecipients } = require("./notifications");

const MAX_COMMENT_LENGTH = 2000;

// Check and tidy the text of a new comment.
// Returns { text } when it is fine, or { error } with a message for the user.
function checkCommentText(raw) {
  if (typeof raw !== "string") return { error: "Comment text is required" };
  const text = raw.trim();
  if (text.length === 0) return { error: "Comment cannot be empty" };
  if (text.length > MAX_COMMENT_LENGTH) {
    return { error: `Comment must be at most ${MAX_COMMENT_LENGTH} characters` };
  }
  return { text };
}

// Who hears about a new comment: the task's assignee and everyone who already
// commented on the task, each once, never the person who wrote it.
function commentRecipients({ assigneeId, earlierCommenterIds = [], authorId }) {
  return pickRecipients([assigneeId, ...earlierCommenterIds], authorId);
}

// May this person delete the comment? Its author always may; a supervisor of the team may too.
function canDeleteComment({ commentAuthorId, userId, isSupervisor }) {
  return commentAuthorId === userId || isSupervisor === true;
}

// A short preview of the comment for the notification bell.
function previewText(text, max = 60) {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

module.exports = { MAX_COMMENT_LENGTH, checkCommentText, commentRecipients, canDeleteComment, previewText };
