import { fileURLToPath } from "node:url";

// ---------- Security headers ----------
// The backend's address, so the Content-Security-Policy can allow the API calls and
// the live-notification socket (ws:// or wss://) to it and nothing else.
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api").origin;
const socketOrigin = apiOrigin.replace(/^http/, "ws");
const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy: which places the browser may load code, styles, images and
// connections from. If someone ever manages to inject HTML into a page, this stops it
// from loading a script from their own site or sending data to it.
//  - 'unsafe-inline' scripts: Next.js puts small inline scripts in every page.
//  - 'unsafe-eval' only in development: hot reload needs it.
//  - accounts.google.com: the "Sign in with Google" button.
//  - res.cloudinary.com: evidence files are fetched from Cloudinary when it is used.
//  - blob: evidence files are opened as blob: URLs (TaskDetailDialog.jsx).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://accounts.google.com/gsi/client`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "object-src 'self' blob:", // the browser's PDF viewer, for opened evidence PDFs
  `connect-src 'self' ${apiOrigin} ${socketOrigin} https://accounts.google.com/gsi/ https://res.cloudinary.com`,
  "frame-src https://accounts.google.com/gsi/",
  "frame-ancestors 'none'", // nobody may show this app inside a frame (clickjacking)
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Google sign-in opens a popup that must be able to talk back to this window.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // HTTPS only (one year). Browsers ignore this header on plain http://localhost.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Do not announce "X-Powered-By: Next.js".
  poweredByHeader: false,
  // The repo root has its own package-lock.json (for the neon config), so Next.js would
  // otherwise treat the whole repo as the project and watch the backend and its
  // node_modules too, which uses a lot of memory. Keep it to the frontend folder.
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
