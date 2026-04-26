import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function readPortFromServerEnv() {
  const p = resolve(__dirname, '../server/.env');
  if (!existsSync(p)) return null;
  try {
    const raw = readFileSync(p, 'utf8');
    const m = raw.match(/^\s*PORT\s*=\s*(\d+)/m);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

const portFromFile = readPortFromServerEnv();
const port = Number(process.env.PORT) || portFromFile || 5050;
const url = process.env.API_WAIT_URL || `http://127.0.0.1:${port}/health`;
const maxMs = Number(process.env.API_WAIT_MAX_MS) || 120000;
const stepMs = 400;

const start = Date.now();

async function once() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok;
  } finally {
    clearTimeout(timer);
  }
}

// eslint-disable-next-line no-constant-condition
while (true) {
  try {
    if (await once()) {
      // eslint-disable-next-line no-console
      console.log(`[wait-api] OK ${url} (${Date.now() - start}ms)`);
      process.exit(0);
    }
  } catch {
    /* retry */
  }
  if (Date.now() - start > maxMs) {
    // eslint-disable-next-line no-console
    console.error(`[wait-api] Timed out waiting for ${url}`);
    // eslint-disable-next-line no-console
    console.error('[wait-api] Is the API running? From repo root: npm run dev:server');
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, stepMs));
}
