import { clamp, round1 } from '../utils/scoring.js';
import { flattenUnifiedEnriched } from '../utils/dataMapper.js';
import { getEnrichedDataset } from '../services/enrichedCountryService.js';
import { loadJsonData } from '../utils/dataLoader.js';

/**
 * Merge authoritative `countries.json` row with ETL output from `processed/countries.enriched.json`.
 * Supports v2 nested schema (flattened automatically) and legacy flat rows.
 *
 * @param {object} base - row from countries.json
 * @param {object | null} enriched - slice from enriched.byIso2[iso2]
 * @param {object | null} usEnriched - US slice for PPP consumption reference (prosperity index)
 */
export function mergeCountryWithEnriched(base, enriched, usEnriched) {
  if (!base) return null;

  const flat = flattenUnifiedEnriched(enriched);
  const usFlat = flattenUnifiedEnriched(usEnriched);

  const refConsumption = usFlat?.consumption_per_capita;
  const cons = flat?.consumption_per_capita;
  let prosperityIndex = null;
  if (refConsumption != null && refConsumption > 0 && cons != null) {
    prosperityIndex = round1(clamp(cons / refConsumption, 0.04, 1.2), 3);
  }

  const mergedGdpPerCapita =
    flat?.gdp_per_capita != null && Number.isFinite(flat.gdp_per_capita)
      ? Math.round(flat.gdp_per_capita)
      : base.gdp_per_capita;

  const realGrowthRatePct =
    flat?.growth_rate != null && Number.isFinite(flat.growth_rate) ? flat.growth_rate : null;

  const realFinancialInclusionPct =
    flat?.financial_access != null && Number.isFinite(flat.financial_access) ? flat.financial_access : null;

  const realFinancialDigitalPct =
    flat?.financial_access_digital != null && Number.isFinite(flat.financial_access_digital)
      ? flat.financial_access_digital
      : null;

  const realInternetAccessPct =
    flat?.internet_access_pct != null && Number.isFinite(flat.internet_access_pct)
      ? flat.internet_access_pct
      : null;

  const realAgricultureEmphasis =
    flat?.agriculture_emphasis != null && Number.isFinite(flat.agriculture_emphasis)
      ? flat.agriculture_emphasis
      : null;

  const realSectorStrength =
    flat?.sector_strength_score != null && Number.isFinite(flat.sector_strength_score)
      ? flat.sector_strength_score
      : null;

  const govConsumptionMillionsLcu =
    flat?.gov_consumption_millions_lcu != null && Number.isFinite(flat.gov_consumption_millions_lcu)
      ? flat.gov_consumption_millions_lcu
      : null;

  const govConsumptionYear = flat?.gov_consumption_year ?? null;

  const informalityProxy = base.informal_employment_rate;
  const youthIndicator = base.youth_neet_rate;

  const detailSources = flat?.unified?.meta?.data_sources_detail;

  const realDataInsights = {
    gdpPerCapitaUsd: mergedGdpPerCapita,
    gdpPppProsperityProxy: flat?.gdp_ppp ?? null,
    gdpMarketMillionsUsd: flat?.gdp_market_millions_usd ?? null,
    gdpSeriesYear: flat?.gdp_year ?? null,
    growthRatePct: realGrowthRatePct,
    growthRateSource: flat?.growth_rate_source ?? null,
    consumptionPerCapitaPpp: flat?.consumption_per_capita ?? null,
    consumptionYear: flat?.consumption_year ?? null,
    consumptionGrowthYoyPct: flat?.consumption_growth_yoy_pct ?? null,
    gdpPriceLevelIndex: flat?.gdp_price_level_index ?? null,
    privateConsumptionPriceLevelIndex: flat?.private_consumption_price_level_index ?? null,
    financialInclusionPct: realFinancialInclusionPct,
    financialDigitalPct: realFinancialDigitalPct,
    internetAccessPct: realInternetAccessPct,
    findexYear: flat?.findex_year ?? null,
    informalityProxy,
    youthNeetRate: youthIndicator,
    agricultureEmphasis: realAgricultureEmphasis,
    sectorStrength: realSectorStrength,
    govConsumptionMillionsLcu: govConsumptionMillionsLcu,
    govConsumptionYear,
    dataSources: flat?.data_sources ?? {},
    dataSourcesList: Array.isArray(flat?.unified?.meta?.data_sources) ? flat.unified.meta.data_sources : [],
    dataSourcesDetail: detailSources && typeof detailSources === 'object' ? detailSources : {},
    prosperityIndex
  };

  return {
    ...base,
    gdp_per_capita: mergedGdpPerCapita,
    prosperityIndex,
    realGrowthRatePct,
    realFinancialInclusionPct,
    realFinancialDigitalPct,
    realInternetAccessPct,
    realAgricultureEmphasis,
    realSectorStrength,
    realConsumptionPerCapitaPpp: flat?.consumption_per_capita ?? null,
    realGdpPerCapitaUsd: flat?.gdp_per_capita ?? null,
    govConsumptionMillionsLcu,
    govConsumptionYear,
    realDataInsights,
    unifiedEnriched: flat?.unified ?? null
  };
}

/**
 * Resolved country row for engines (same shape as getCountryView output minus i18n/labels if not passed).
 * @param {string} countryId ISO2
 */
export async function getCountryData(countryId) {
  const j = await loadJsonData('countries.json');
  const countries = j.countries || [];
  const base = countries.find((c) => c.id === String(countryId).toUpperCase()) ?? null;
  if (!base) return null;
  const ds = await getEnrichedDataset();
  const slice = ds.byIso2?.[String(countryId).toUpperCase()] ?? null;
  const usSlice = ds.byIso2?.US ?? null;
  return mergeCountryWithEnriched(base, slice, usSlice);
}
