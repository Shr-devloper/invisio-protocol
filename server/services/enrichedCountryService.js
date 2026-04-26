import { loadJsonData } from '../utils/dataLoader.js';

let enrichedCache = null;

/**
 * @returns {Promise<{ version: number, schema?: string, generatedAt?: string, countries?: Record<string, object>, byIso2: Record<string, object>, byCountryName?: Record<string, object>, validationWarnings?: string[] }>}
 */
export async function getEnrichedDataset() {
  if (!enrichedCache) {
    try {
      enrichedCache = await loadJsonData('processed/countries.enriched.json');
    } catch {
      enrichedCache = { version: 0, byIso2: {}, byCountryName: {} };
    }
  }
  return enrichedCache;
}

export function clearEnrichedCache() {
  enrichedCache = null;
}
