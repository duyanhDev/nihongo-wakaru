import type { NextConfig } from "next";
import { resolve } from "path";

// One env file for the whole repo (see ../.env.production). Real env vars win; a missing file is fine.
try {
  process.loadEnvFile(resolve(__dirname, "../.env.production"));
} catch {}

// The browser only talks to this site's /api/*; Next forwards it to the backend. That keeps the session cookie
// first-party even though the backend lives on another domain. Read at build time, so rebuild after changing it.
// NEXT_PUBLIC_API_URL is the old name, still honoured so existing env files keep working.
const API_URL = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Inline explicitly: Next only auto-loads env files from this folder, not the repo root.
  env: {
    NEXT_PUBLIC_USE_SAMPLE: process.env.NEXT_PUBLIC_USE_SAMPLE ?? "",
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  },
  rewrites: async () => [{ source: "/api/:path*", destination: `${API_URL}/:path*` }],
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
