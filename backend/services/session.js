// Is a login token issued at `issuedAtSeconds` still accepted, given the user's
// sessionsValidFrom (set when the password is reset)? Pure function, no I/O.
// JWT times are in whole seconds, so the reset time is rounded down to a second.
function tokenStillValid(issuedAtSeconds, sessionsValidFrom) {
  if (!sessionsValidFrom) return true;
  return issuedAtSeconds >= Math.floor(new Date(sessionsValidFrom).getTime() / 1000);
}

module.exports = { tokenStillValid };
