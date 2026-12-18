// Security headers for every API response (the same ideas as the "helmet" package,
// written out so there is no extra dependency and every line can be explained).
// The API only ever answers with JSON or a file download, never with a web page, so
// it can use the strictest settings: nothing may load, run or frame its responses.
function securityHeaders(req, res, next) {
  res.set({
    // Run nothing, load nothing, and never show this response inside a frame.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    // Trust the Content-Type we send; never guess ("sniff") a different one.
    "X-Content-Type-Options": "nosniff",
    // Older browsers that ignore frame-ancestors.
    "X-Frame-Options": "DENY",
    // Never send our URLs (which contain ids) to other sites.
    "Referrer-Policy": "no-referrer",
    // Keep other sites' windows from getting a handle on ours.
    "Cross-Origin-Opener-Policy": "same-origin",
  });
  // HTTPS only from now on (one year). Only sent in production, so local http:// still works.
  if (process.env.NODE_ENV === "production") {
    res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
}

module.exports = { securityHeaders };
