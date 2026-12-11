// Tiny in-memory rate limiter (no extra dependency).
// Allows `max` requests per `windowMs` for each IP address + route.
// Good enough for one server process; use Redis if you ever run several.
function rateLimit({ windowMs, max }) {
  const hits = new Map(); // key -> { count, resetAt }

  return (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Too many requests, please try again later" });
    }
    next();
  };
}

module.exports = { rateLimit };
