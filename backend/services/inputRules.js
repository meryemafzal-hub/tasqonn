// Shared input checks for request bodies. Pure functions, no I/O, so they are unit-tested
// in tests/inputRules.test.js. React already escapes text when it shows it, so these checks
// are about types and sizes: a JSON object where text belongs, or a 90 KB "title".

// Longest text accepted for each kind of field.
const MAX_LENGTH = {
  name: 100, // person, team, project, sprint, skill
  title: 200, // task title
  description: 5000, // task / team / project description, sprint goal
  note: 1000, // time log note
};

// Check an optional or required text field.
// Returns { value } (trimmed text, or null when empty and not required) or { error }.
function cleanText(raw, { field, max, required = false }) {
  if (raw === undefined || raw === null || raw === "") {
    return required ? { error: `${field} is required` } : { value: null };
  }
  if (typeof raw !== "string") return { error: `${field} must be text` };
  const value = raw.trim();
  if (!value) return required ? { error: `${field} is required` } : { value: null };
  if (value.length > max) return { error: `${field} must be at most ${max} characters` };
  return { value };
}

// One plain email address. A comma or space would let a request send mail to several
// addresses at once, and a newline could add mail headers.
function isValidEmail(email) {
  return typeof email === "string" && email.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email);
}

// bcrypt only reads the first 72 bytes of a password, so longer ones are refused rather
// than silently cut short.
const PASSWORD_RULE = "Password must be 8 to 72 characters long";
function isValidPassword(password) {
  if (typeof password !== "string") return false;
  return password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72;
}

// A date the database can store: an empty value means "no date", anything else must parse.
// Returns { value: Date | null } or { error }.
function cleanDate(raw, field) {
  if (raw === undefined || raw === null || raw === "") return { value: null };
  if (typeof raw !== "string" && typeof raw !== "number") return { error: `${field} must be a date` };
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { error: `${field} must be a real date` };
  return { value: date };
}

// Spreadsheet apps run a cell that starts with = + - @ (or tab / carriage return) as a
// formula, so a user named "=HYPERLINK(...)" could attack whoever opens the CSV report.
// A leading apostrophe makes the cell plain text.
function csvSafe(value) {
  if (typeof value !== "string") return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

module.exports = { MAX_LENGTH, cleanText, isValidEmail, isValidPassword, PASSWORD_RULE, cleanDate, csvSafe };
