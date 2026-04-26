import { loadJsonData } from '../utils/dataLoader.js';

let fileCache = null;

/**
 * @returns {Promise<object>}
 */
export async function getCountryLanguageFile() {
  if (!fileCache) {
    fileCache = await loadJsonData('countryConfigs.json');
  }
  return fileCache;
}

/**
 * Clear cache (e.g. tests)
 */
export function clearLanguageConfigCache() {
  fileCache = null;
}

/**
 * @param {{ countryId?: string; countryName?: string }} p
 * @returns {Promise<{ language: string; fallback_language: string; voice_locale: string }>}
 */
export async function resolveLanguageForCountry({ countryId, countryName }) {
  const f = await getCountryLanguageFile();
  const defaults = { ...f.defaults };
  if (countryId && f.byCountryId?.[countryId]) {
    return { ...defaults, ...f.byCountryId[countryId] };
  }
  if (countryName && f.byCountryName?.[countryName]) {
    return { ...defaults, ...f.byCountryName[countryName] };
  }
  return defaults;
}

/**
 * Effective content language: override wins, else country config.
 * @param {string | undefined} override — ISO or BCP-47 code, or 'auto'
 * @param {{ language: string }} countryI18n
 * @returns {string}
 */
export function resolveContentLanguage(override, countryI18n) {
  if (!override || override === 'auto') {
    return countryI18n?.language || 'en';
  }
  const o = String(override).trim();
  if (!o) return countryI18n?.language || 'en';
  return o;
}

/**
 * Strip region for translation target when a provider only supports ISO 639-1.
 * @param {string} code
 * @returns {string}
 */
export function primaryLanguageCode(code) {
  if (!code || typeof code !== 'string') return 'en';
  const c = code.trim();
  if (c.length === 2) return c.toLowerCase();
  const p = c.split(/[-_]/)[0];
  return p ? p.toLowerCase() : 'en';
}
