import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The repo root has its own package-lock.json (for the neon config), so Next.js would
  // otherwise treat the whole repo as the project and watch the backend and its
  // node_modules too, which uses a lot of memory. Keep it to the frontend folder.
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
  },
};

export default nextConfig;
