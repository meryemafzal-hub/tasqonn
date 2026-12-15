// The short explanations people write: why evidence was rejected, why a flag is unfair.
// Pure function, so it can be unit-tested.
const MIN_LENGTH = 5;
const MAX_LENGTH = 500;
const LENGTH_RULE = `${MIN_LENGTH} to ${MAX_LENGTH} characters`;

// Returns the trimmed text, or null if it is missing, too short or too long.
function cleanExplanation(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  return trimmed.length >= MIN_LENGTH && trimmed.length <= MAX_LENGTH ? trimmed : null;
}

module.exports = { cleanExplanation, LENGTH_RULE };
