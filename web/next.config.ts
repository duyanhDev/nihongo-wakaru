import type { NextConfig } from "next";
import { resolve } from "path";

// One env file for the whole repo (see ../.env.production). Real env vars win; a missing file is fine.
try {
  process.loadEnvFile(resolve(__dirname, "../.env.production"));
} catch {}

const nextConfig: NextConfig = {
  // Inline explicitly: Next only auto-loads env files from this folder, not the repo root.
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "",
    NEXT_PUBLIC_USE_SAMPLE: process.env.NEXT_PUBLIC_USE_SAMPLE ?? "",
  },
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
