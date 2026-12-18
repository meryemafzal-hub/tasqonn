// Tiny in-memory rate limiter (no extra dependency).
// Allows `max` requests per `windowMs` for each IP address + route, and also for each
// email address + route, so spreading guesses over many IPs does not help either.
// Good enough for one server process; use Redis if you ever run several.

// The route as written in the code ("/api/auth/reset-password"), never the raw URL.
// Express matches "/Reset-Password/" to the same handler, so counting by the raw URL
// would give every spelling its own fresh allowance.
function routeKey(req) {
  const routePath = req.route ? req.route.path : req.path;
  return `${req.baseUrl}${routePath}`.toLowerCase();
}

function rateLimit({ windowMs, max }) {
  const hits = new Map(); // key -> { count, resetAt }

  // Count one request for this key. Returns the entry so the caller can check it.
  function count(key, now) {
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    return entry;
  }

  return (req, res, next) => {
    const now = Date.now();
    const route = routeKey(req);

    const entries = [count(`ip:${req.ip}:${route}`, now)];
    const email = req.body && typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (email) entries.push(count(`email:${email}:${route}`, now));

    const blocked = entries.find((entry) => entry.count > max);
    if (blocked) {
      res.set("Retry-After", String(Math.ceil((blocked.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Too many requests, please try again later" });
    }
    next();
  };
}

module.exports = { rateLimit, routeKey };
