const test = require("node:test");
const assert = require("node:assert");
const {
  MAX_COMMENT_LENGTH,
  checkCommentText,
  commentRecipients,
  canDeleteComment,
  previewText,
} = require("../services/comments");

test("comment text: trimmed, not empty, not too long", () => {
  assert.deepStrictEqual(checkCommentText("  Looks good  "), { text: "Looks good" });
  assert.ok(checkCommentText("   ").error);
  assert.ok(checkCommentText(undefined).error);
  assert.ok(checkCommentText(42).error);
  assert.ok(checkCommentText("a".repeat(MAX_COMMENT_LENGTH + 1)).error);
  assert.strictEqual(checkCommentText("a".repeat(MAX_COMMENT_LENGTH)).text.length, MAX_COMMENT_LENGTH);
});

test("comment recipients: assignee and earlier commenters, once each, never the author", () => {
  assert.deepStrictEqual(commentRecipients({ assigneeId: 2, earlierCommenterIds: [3, 2, 5], authorId: 5 }), [2, 3]);
  assert.deepStrictEqual(commentRecipients({ assigneeId: 2, earlierCommenterIds: [], authorId: 2 }), []);
  assert.deepStrictEqual(commentRecipients({ assigneeId: null, earlierCommenterIds: [4], authorId: 1 }), [4]);
});

test("deleting a comment: its author or a team supervisor", () => {
  assert.strictEqual(canDeleteComment({ commentAuthorId: 1, userId: 1, isSupervisor: false }), true);
  assert.strictEqual(canDeleteComment({ commentAuthorId: 1, userId: 2, isSupervisor: true }), true);
  assert.strictEqual(canDeleteComment({ commentAuthorId: 1, userId: 2, isSupervisor: false }), false);
});

test("preview: short text unchanged, long text cut with an ellipsis", () => {
  assert.strictEqual(previewText("short"), "short");
  const long = previewText("x".repeat(100));
  assert.strictEqual(long.length, 60);
  assert.ok(long.endsWith("…"));
});
