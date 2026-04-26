import { loadJsonData } from '../utils/dataLoader.js';
import { round1 } from '../utils/scoring.js';
import { mergeCountryWithEnriched } from '../config/countryConfig.js';
import { getEnrichedDataset, clearEnrichedCache } from './enrichedCountryService.js';
import { resolveLanguageForCountry, clearLanguageConfigCache } from './languageConfigService.js';

let countriesDatasetCache = null;
let defaultsCache = null;

/**
 * @returns {Promise<{ version: number, referenceGdpPppUsd: number, countries: object[] }>}
 */
export async function getCountriesDataset() {
  if (!countriesDatasetCache) {
    countriesDatasetCache = await loadJsonData('countries.json');
  }
  return countriesDatasetCache;
}

/**
 * @returns {Promise<{ labels: object }>}
 */
export async function getConfigDefaults() {
  if (!defaultsCache) {
    defaultsCache = await loadJsonData('countryConfigDefaults.json');
  }
  return defaultsCache;
}

/**
 * Rich country object for services + API (all data from JSON, no code forks).
 * @param {string} countryId
 */
export async function getCountryView(countryId) {
  const { countries, referenceGdpPppUsd } = await getCountriesDataset();
  const { labels } = await getConfigDefaults();
  const row = countries.find((c) => c.id === countryId) ?? null;
  if (!row) return null;

  const enrichedDs = await getEnrichedDataset();
  const slice = enrichedDs.byIso2?.[String(countryId).toUpperCase()] ?? null;
  const usEnriched = enrichedDs.byIso2?.US ?? null;
  const merged = mergeCountryWithEnriched(row, slice, usEnriched);

  const gdpRatio = referenceGdpPppUsd > 0 ? merged.gdp_per_capita / referenceGdpPppUsd : 0;
  const formalShare = 1 - Math.min(0.95, merged.informal_employment_rate);
  const i18n = await resolveLanguageForCountry({ countryId: merged.id, countryName: merged.name });
  return {
    ...merged,
    labels,
    i18n,
    economicSignals: {
      gdpRatioVsReference: round1(gdpRatio, 3),
      wageEarningsIndex: merged.laborEarningsIndex,
      formalWorkShare: round1(formalShare, 2),
      informalityPressure: merged.informal_employment_rate,
      youthNeetRate: merged.youth_neet_rate,
      referenceGdpPppUsd,
      prosperityIndex: merged.prosperityIndex,
      realDataInsights: merged.realDataInsights
    }
  };
}

/**
 * @deprecated Use getCountryView — kept for internal naming clarity
 * @param {string} countryId
 */
export async function getCountryConfig(countryId) {
  return getCountryView(countryId);
}

/**
 * @returns {Promise<{ version: number, countries: object[] }>}
 */
export async function getCountryCatalog() {
  const { countries, version, referenceGdpPppUsd } = await getCountriesDataset();
  const enrichedDs = await getEnrichedDataset();
  const usEnriched = enrichedDs.byIso2?.US ?? null;
  const withI18n = await Promise.all(
    countries.map(async (c) => {
      const slice = enrichedDs.byIso2?.[String(c.id).toUpperCase()] ?? null;
      const merged = mergeCountryWithEnriched(c, slice, usEnriched);
      return {
        ...merged,
        i18n: await resolveLanguageForCountry({ countryId: c.id, countryName: c.name })
      };
    })
  );
  return { version, referenceGdpPppUsd, countries: withI18n };
}

/**
 * @returns {Promise<string[]>}
 */
export async function getCountryIds() {
  const { countries } = await getCountriesDataset();
  return countries.map((c) => c.id);
}

export function clearConfigCache() {
  countriesDatasetCache = null;
  defaultsCache = null;
  clearEnrichedCache();
  clearLanguageConfigCache();
}

export { resolveLanguageForCountry, resolveContentLanguage, primaryLanguageCode } from './languageConfigService.js';
