import { resolve } from 'path';

// Single env file shared with the web app, at the repo root. Real env vars win; a missing file is fine (deployed).
try {
  process.loadEnvFile(resolve(__dirname, '../../.env.production'));
} catch {}
