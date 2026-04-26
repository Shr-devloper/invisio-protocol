/**
 * Shared helpers for ETL and runtime country enrichment (no raw CSV reads here).
 */

/** @type {Record<string, string>} */
const COUNTRY_ALIASES = {
  'united states of america': 'united states',
  'united kingdom of great britain and northern ireland': 'united kingdom',
  'russian federation': 'russia',
  'korea, rep.': 'korea, republic of',
  'korea, rep': 'korea, republic of',
  'viet nam': 'vietnam',
  'venezuela, rb': 'venezuela',
  'venezuela (bolivarian republic of)': 'venezuela',
  'iran, islamic rep.': 'iran',
  'egypt, arab rep.': 'egypt',
  'türkiye': 'turkiye',
  turkey: 'turkiye',
  'syrian arab republic': 'syria',
  'lao pdr': 'laos',
  'micronesia, fed. sts.': 'micronesia',
  'congo, dem. rep.': 'congo, democratic republic',
  'congo, rep.': 'congo',
  'yemen, rep.': 'yemen',
  'gambia, the': 'gambia',
  'bahamas, the': 'bahamas',
  'hong kong sar, china': 'hong kong',
  'macao sar, china': 'macao'
};

/**
 * Normalize country labels for cross-dataset matching.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeCountryName(raw) {
  if (raw == null || typeof raw !== 'string') return '';
  let s = raw.trim().toLowerCase();
  s = s.replace(/^"|"$/g, '');
  s = s.replace(/\s+/g, ' ');
  const alias = COUNTRY_ALIASES[s];
  if (alias) s = alias;
  return s;
}

/**
 * Parse numeric cell; handles NA, empty, commas.
 * @param {unknown} v
 * @returns {number | null}
 */
export function parseNumeric(v) {
  if (v == null) return null;
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  const s = String(v).trim();
  if (!s || s === 'NA' || s === 'N/A' || s === '..') return null;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/**
 * Pick latest observation by TIME_PERIOD (year).
 * @template {{ year: number }} T
 * @param {T[]} rows
 * @param {(r: T) => number} yearGetter
 * @param {(r: T) => number | null} valueGetter
 * @returns {{ row: T | null; year: number | null; value: number | null }}
 */
export function extractLatestValue(rows, yearGetter, valueGetter) {
  let best = /** @type {T | null} */ (null);
  let bestYear = /** @type {number | null} */ (null);
  for (const r of rows) {
    const y = yearGetter(r);
    const val = valueGetter(r);
    if (y == null || !Number.isFinite(y) || val == null || !Number.isFinite(val)) continue;
    if (bestYear == null || y > bestYear) {
      best = r;
      bestYear = y;
    }
  }
  const v = best ? valueGetter(best) : null;
  return { row: best, year: bestYear, value: v };
}

/**
 * Unit helpers for normalized storage.
 * @param {'ratio_to_percent' | 'identity'} mode
 * @param {number | null} v
 * @returns {number | null}
 */
export function convertUnits(mode, v) {
  if (v == null || !Number.isFinite(v)) return null;
  if (mode === 'ratio_to_percent') {
    if (v > 1.0001 || v < 0) return clampPercent(v <= 1 ? v * 100 : v);
    return clampPercent(v * 100);
  }
  return v;
}

/** @param {number} x */
function clampPercent(x) {
  return Math.max(0, Math.min(100, Math.round(x * 1000) / 1000));
}

/**
 * Known World Bank Data360 aggregate / non-ISO REF_AREA codes (3 letters).
 * Excludes genuine ISO-like codes that are also regions — we rely on allowlist from deployment countries instead.
 * @param {string} code
 * @param {Set<string>} allowedIso3
 * @returns {boolean}
 */
export function isIso3CountryCode(code, allowedIso3) {
  if (!code || code.length !== 3) return false;
  return allowedIso3.has(code.toUpperCase());
}

/**
 * Derive sector proxies from configured key_sectors (until a country ag-value-added series is wired).
 * @param {string[] | undefined} keySectors
 */
export function sectorMetricsFromKeySectors(keySectors) {
  const sectors = Array.isArray(keySectors) ? keySectors.map((s) => String(s).toLowerCase()) : [];
  const n = sectors.length || 1;
  const agCount = sectors.filter((s) => s.includes('agri') || s.includes('textile') || s === 'agriculture').length;
  const agricultureEmphasis = Math.round((agCount / n) * 1000) / 1000;
  const sectorStrength = Math.round((0.55 + 0.45 * (1 - agricultureEmphasis * 0.85)) * 1000) / 1000;
  return {
    agriculture_share: agricultureEmphasis,
    sector_strength: sectorStrength,
    agriculture_emphasis: agricultureEmphasis
  };
}

/**
 * If enriched row uses nested unified schema, flatten for merge + legacy services.
 * @param {object | null | undefined} enriched
 * @returns {object | null}
 */
export function flattenUnifiedEnriched(enriched) {
  if (!enriched || typeof enriched !== 'object') return null;
  if (!enriched.economic) {
    return enriched;
  }

  const e = enriched.economic;
  const g = enriched.government;
  const d = enriched.digital;
  const s = enriched.sector;
  const meta = enriched.meta;

  const dsFlat = meta?.data_sources;
  const data_sources =
    dsFlat && typeof dsFlat === 'object' && !Array.isArray(dsFlat)
      ? dsFlat
      : Array.isArray(dsFlat)
        ? Object.fromEntries(dsFlat.map((x, i) => [`source_${i}`, String(x)]))
        : {};

  return {
    iso2: enriched.iso2,
    iso3: enriched.iso3,
    country_name: enriched.country_name,
    gdp_per_capita: e.gdp_per_capita ?? null,
    gdp_ppp: e.gdp_ppp ?? null,
    gdp_market_millions_usd: e.gdp_market_millions_usd ?? null,
    gdp_year: e.gdp_year ?? null,
    consumption_per_capita: e.consumption_per_capita ?? null,
    consumption_year: e.consumption_year ?? null,
    consumption_growth_yoy_pct: e.consumption_growth_yoy_pct ?? null,
    gdp_price_level_index: e.gdp_price_level_index ?? null,
    private_consumption_price_level_index:
      e.private_consumption_price_level_index ?? e.privateConsumptionPriceLevelIndex ?? null,
    growth_rate: e.growth_rate ?? null,
    growth_rate_source: e.growth_rate_source ?? null,
    financial_access: d?.financial_inclusion ?? null,
    financial_access_digital: d?.financial_services_digital ?? null,
    internet_access_pct: d?.internet_access ?? null,
    findex_year: d?.findex_year ?? null,
    gov_consumption_millions_lcu: g?.gov_consumption_volume_millions_lcu ?? null,
    gov_consumption_year: g?.gov_consumption_year ?? null,
    agriculture_emphasis: s?.agriculture_emphasis ?? s?.agriculture_share ?? null,
    sector_strength_score: s?.sector_strength ?? null,
    population_survey: enriched.population_survey ?? null,
    data_sources,
    unified: enriched
  };
}
