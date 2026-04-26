import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dataDir = join(__dirname, '..', 'data');

/**
 * @template T
 * @param {string} filename
 * @returns {Promise<T>}
 */
export async function loadJsonData(filename) {
  const path = join(dataDir, filename);
  const raw = await readFile(path, 'utf-8');
  return JSON.parse(raw);
}

export function getDataDir() {
  return dataDir;
}
