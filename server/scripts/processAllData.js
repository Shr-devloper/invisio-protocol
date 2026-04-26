/**
 * Unified ETL: reads `server/data/raw` + `datasetRegistry.json`, normalizes World Bank / Findex-style
 * tables, merges sector hints from `countries.json`, writes nested v2 enrichment and a flattened
 * mirror for the API (`countries.enriched.json` under server and optionally repo `data/processed`).
 * Run from repo root: `npm run data:process-all`
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import csv from 'csv-parser';
import xlsx from 'xlsx';
import { parseNumeric, normalizeCountryName, sectorMetricsFromKeySectors } from '../utils/dataMapper.js';
import { handleMissingValues } from '../utils/dataNormalizer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = join(__dirname, '..');
const REPO_ROOT = join(SERVER_ROOT, '..');
const RAW = join(SERVER_ROOT, 'data', 'raw');
const PROCESSED_DIR = join(SERVER_ROOT, 'data', 'processed');
const OUT_FILE = join(PROCESSED_DIR, 'countries.enriched.json');
const ROOT_PROCESSED_DIR = join(REPO_ROOT, 'data', 'processed');
const ROOT_OUT_FILE = join(ROOT_PROCESSED_DIR, 'countries.enriched.json');
const REGISTRY_PATH = join(SERVER_ROOT, 'data', 'etl', 'datasetRegistry.json');

/** @param {string} filePath */
function readCsvRecords(filePath) {
  return new Promise((resolve, reject) => {
    const rows = [];
    createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject);
  });
}

function loadRegistry() {
  try {
    return JSON.parse(readFileSync(REGISTRY_PATH, 'utf-8'));
  } catch {
    return { datasets: [], excel: {} };
  }
}

function loadIso2Map() {
  const p = join(SERVER_ROOT, 'data', 'iso2_to_iso3.json');
  const j = JSON.parse(readFileSync(p, 'utf-8'));
  return j.map;
}

function loadAppCountries() {
  const p = join(SERVER_ROOT, 'data', 'countries.json');
  const j = JSON.parse(readFileSync(p, 'utf-8'));
  return j.countries || [];
}

/**
 * @param {Record<string, unknown>[]} rows
 * @param {string} indicator
 */
function buildMpoLatestByIso3(rows, indicator) {
  /** @type {Map<string, { byYear: Map<number, number[]> }>} */
  const acc = new Map();
  for (const r of rows) {
    if (String(r.INDICATOR) !== indicator) continue;
    if (String(r.OBS_STATUS || '') !== 'A') continue;
    const iso = String(r.REF_AREA || '').toUpperCase();
    if (!iso || iso.length !== 3) continue;
    const y = parseInt(String(r.TIME_PERIOD || ''), 10);
    const v = parseNumeric(r.OBS_VALUE);
    if (!Number.isFinite(y) || v == null) continue;
    if (!acc.has(iso)) acc.set(iso, { byYear: new Map() });
    const bucket = acc.get(iso).byYear;
    if (!bucket.has(y)) bucket.set(y, []);
    bucket.get(y).push(v);
  }
  /** @type {Map<string, { millions: number, year: number, growthYoyPct: number | null }>} */
  const out = new Map();
  for (const [iso, { byYear }] of acc) {
    const years = [...byYear.keys()].sort((a, b) => a - b);
    if (!years.length) continue;
    const lastY = years[years.length - 1];
    const vals = byYear.get(lastY) || [];
    const millions = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    let growthYoyPct = null;
    if (years.length >= 2) {
      const prevY = years[years.length - 2];
      const pv = byYear.get(prevY) || [];
      const prevAvg = pv.reduce((a, b) => a + b, 0) / (pv.length || 1);
      if (prevAvg > 0) growthYoyPct = ((millions / prevAvg) - 1) * 100;
    }
    out.set(iso, { millions, year: lastY, growthYoyPct });
  }
  return out;
}

/**
 * @param {Record<string, unknown>[]} rows
 */
function buildWdiByIso3(rows) {
  /** @type {Map<string, Record<string, unknown>[]>} */
  const byIso = new Map();
  for (const r of rows) {
    const iso = String(r.REF_AREA || '').toUpperCase();
    if (!iso || iso.length !== 3) continue;
    if (!byIso.has(iso)) byIso.set(iso, []);
    byIso.get(iso).push(r);
  }
  /** @type {Map<string, object>} */
  const m = new Map();
  for (const [iso, list] of byIso) {
    const pickLatest = (code) => {
      const arr = list.filter((r) => String(r.INDICATOR) === code);
      let bestY = -Infinity;
      let bestV = /** @type {number | null} */ (null);
      for (const r of arr) {
        const y = parseInt(String(r.TIME_PERIOD || ''), 10);
        const v = parseNumeric(r.OBS_VALUE);
        if (!Number.isFinite(y) || v == null || String(r.OBS_STATUS || '') !== 'A') continue;
        if (y > bestY) {
          bestY = y;
          bestV = v;
        }
      }
      return bestY === -Infinity ? { y: null, v: null } : { y: bestY, v: bestV };
    };
    const c = pickLatest('WB_WDI_NE_CON_PCAP_PP_KD');
    const pliGdp = pickLatest('WB_WDI_PA_NUS_GDP_PLI');
    const pliPriv = pickLatest('WB_WDI_PA_NUS_PRVT_PLI');
    const consRows = list.filter((r) => String(r.INDICATOR) === 'WB_WDI_NE_CON_PCAP_PP_KD');
    let consGrowth = /** @type {number | null} */ (null);
    if (consRows.length >= 2) {
      const ys = consRows
        .map((r) => ({
          y: parseInt(String(r.TIME_PERIOD || ''), 10),
          v: parseNumeric(r.OBS_VALUE),
          ok: String(r.OBS_STATUS || '') === 'A'
        }))
        .filter((x) => x.ok && Number.isFinite(x.y) && x.v != null)
        .sort((a, b) => b.y - a.y);
      if (ys.length >= 2 && ys[0].v && ys[1].v) consGrowth = ((ys[0].v / ys[1].v) - 1) * 100;
    }
    m.set(iso, {
      consumptionPerCapitaPpp: c.v,
      consumptionYear: c.y,
      consumptionGrowthYoyPct: consGrowth,
      gdpPriceLevelIndex: pliGdp.v,
      priceLevelYear: pliGdp.y,
      privateConsumptionPriceLevelIndex: pliPriv.v,
      privatePriceLevelYear: pliPriv.y
    });
  }
  return m;
}

/**
 * @param {Record<string, unknown>[]} rows
 */
function buildFindexByIso3(rows) {
  /** @type {Map<string, Record<string, unknown>[]>} */
  const byIso = new Map();
  for (const r of rows) {
    const g = String(r.group || '').toLowerCase();
    const g2 = String(r.group2 || '').toLowerCase();
    if (g !== 'all' || g2 !== 'all') continue;
    const iso = String(r.codewb || '').toUpperCase();
    if (!iso || iso.length !== 3) continue;
    if (!byIso.has(iso)) byIso.set(iso, []);
    byIso.get(iso).push(r);
  }
  /** @type {Map<string, Record<string, unknown>>} */
  const out = new Map();
  for (const [iso, list] of byIso) {
    let bestY = -Infinity;
    let best = /** @type {Record<string, unknown> | null} */ (null);
    for (const r of list) {
      const y = parseInt(String(r.year || ''), 10);
      if (!Number.isFinite(y)) continue;
      if (y > bestY) {
        bestY = y;
        best = r;
      }
    }
    if (best) out.set(iso, best);
  }
  return out;
}

/**
 * Optional Excel overlays in raw/ (country-keyed tables).
 * @param {string} rawDir
 */
function readExcelSupplements(rawDir) {
  /** @type {Map<string, Record<string, unknown>>} */
  const byNorm = new Map();
  let files = [];
  try {
    files = readdirSync(rawDir).filter((f) => /\.xlsx$/i.test(f) || /\.xls$/i.test(f));
  } catch {
    return byNorm;
  }
  for (const f of files) {
    if (/globalfindexdatabase/i.test(f) && /\.xlsx$/i.test(f)) {
      continue;
    }
    const fp = join(rawDir, f);
    try {
      const wb = xlsx.readFile(fp, { cellDates: true });
      for (const sn of wb.SheetNames) {
        const sheet = wb.Sheets[sn];
        const data = xlsx.utils.sheet_to_json(sheet, { defval: null });
        for (const row of data) {
          if (!row || typeof row !== 'object') continue;
          const c =
            row.Country ??
            row.country ??
            row.countrynewwb ??
            row.ECONOMY ??
            row.economy ??
            row['Country Name'];
          if (c == null || String(c).trim() === '') continue;
          const key = normalizeCountryName(String(c));
          byNorm.set(key, { ...row, _sourceFile: f, _sheet: sn });
        }
      }
    } catch (e) {
      console.warn(`Excel read skipped ${f}:`, e instanceof Error ? e.message : e);
    }
  }
  return byNorm;
}

function collectSources(metaList) {
  const set = new Set();
  for (const m of metaList) {
    if (m) set.add(m);
  }
  return [...set];
}

/**
 * @param {Map<string, Record<string, unknown>>} excelByCountryNorm
 */
function buildUnifiedForCountry(iso3, iso2, displayName, baseCountry, mpo, wdi, findex, gov, excelByCountryNorm) {
  const pop = findex ? parseNumeric(findex.pop_adult) : null;
  const gdpM = mpo?.millions ?? null;
  let gdpPerCapita = null;
  if (gdpM != null && pop != null && pop > 0) gdpPerCapita = Math.round((gdpM * 1e6) / pop);

  const account = findex ? parseNumeric(findex.account_t_d) : null;
  const mobile = findex ? parseNumeric(findex.mobileaccount_t_d) : null;
  const dig = findex ? parseNumeric(findex.dig_acc) : null;
  const internetRaw = findex ? parseNumeric(findex.internet) : null;
  let internetPct = internetRaw != null ? (internetRaw <= 1 ? internetRaw * 100 : internetRaw) : null;

  const excelRow = excelByCountryNorm.get(normalizeCountryName(displayName));
  let excelOverlayUsed = false;
  if (excelRow && internetPct == null) {
    const v = parseNumeric(excelRow.internet_access ?? excelRow.Internet ?? excelRow.INTERNET);
    if (v != null) {
      internetPct = v <= 1 ? v * 100 : v;
      excelOverlayUsed = true;
    }
  }

  const financialInclusion = account != null ? Math.round(account * 1000) / 10 : null;
  const financialDigital = dig != null ? Math.round(dig * 1000) / 10 : mobile != null ? Math.round(mobile * 1000) / 10 : null;

  const growthRate = mpo?.growthYoyPct ?? wdi?.consumptionGrowthYoyPct ?? null;
  const growthSource = mpo?.growthYoyPct != null ? 'gdp_yoy' : wdi?.consumptionGrowthYoyPct != null ? 'consumption_yoy' : null;

  const consumption = wdi?.consumptionPerCapitaPpp != null ? Math.round(wdi.consumptionPerCapitaPpp * 100) / 100 : null;

  const sector = sectorMetricsFromKeySectors(baseCountry.key_sectors);

  const dataSources = collectSources([
    mpo ? 'World Bank Macro Poverty Outlook (Data360)' : null,
    wdi?.consumptionPerCapitaPpp != null ? 'World Bank WDI (Data360)' : null,
    wdi?.gdpPriceLevelIndex != null ? 'World Bank WDI — price level (Data360)' : null,
    wdi?.privateConsumptionPriceLevelIndex != null ? 'World Bank WDI — private PLI (Data360)' : null,
    gov ? 'World Bank MPO — government consumption volume (Data360)' : null,
    findex ? 'World Bank Global Findex' : null,
    excelOverlayUsed ? `Supplemental table (${excelRow?._sourceFile || 'excel'})` : null,
    'INVISIO country profile — sector emphasis proxy'
  ]);

  const metaSourcesObj = {
    gdp: mpo ? 'World Bank' : null,
    consumption: wdi?.consumptionPerCapitaPpp != null ? 'World Bank' : null,
    findex: findex ? 'Global Findex' : null,
    government: gov ? 'World Bank' : null,
    sector_proxy: 'INVISIO key_sectors',
    excel: excelOverlayUsed ? 'Excel' : null
  };

  const unified = handleMissingValues({
    iso2,
    iso3,
    country_name: displayName,
    population_survey: pop,
    economic: {
      gdp_per_capita: gdpPerCapita,
      gdp_ppp: consumption,
      gdp_ppp_note: consumption != null ? 'Household consumption PPP per capita as prosperity proxy (WDI)' : null,
      gdp_market_millions_usd: gdpM != null ? Math.round(gdpM * 100) / 100 : null,
      gdp_year: mpo?.year ?? null,
      growth_rate: growthRate != null ? Math.round(growthRate * 100) / 100 : null,
      growth_rate_source: growthSource,
      consumption_per_capita: consumption,
      consumption_year: wdi?.consumptionYear ?? null,
      consumption_growth_yoy_pct:
        wdi?.consumptionGrowthYoyPct != null ? Math.round(wdi.consumptionGrowthYoyPct * 100) / 100 : null,
      gdp_price_level_index: wdi?.gdpPriceLevelIndex != null ? Math.round(wdi.gdpPriceLevelIndex * 1000) / 1000 : null,
      private_consumption_price_level_index:
        wdi?.privateConsumptionPriceLevelIndex != null
          ? Math.round(wdi.privateConsumptionPriceLevelIndex * 1000) / 1000
          : null
    },
    government: {
      gov_consumption_volume_millions_lcu: gov != null ? Math.round(gov.millions * 100) / 100 : null,
      gov_consumption_year: gov?.year ?? null,
      gov_expenditure_note: 'Volume in national currency (millions); cross-country comparison requires deflators.'
    },
    digital: {
      internet_access: internetPct != null ? Math.round(internetPct * 10) / 10 : null,
      financial_inclusion: financialInclusion,
      financial_services_digital: financialDigital,
      findex_year: findex ? parseInt(String(findex.year || ''), 10) || null : null
    },
    sector: {
      agriculture_share: sector.agriculture_share,
      sector_strength: sector.sector_strength,
      agriculture_emphasis: sector.agriculture_emphasis
    },
    meta: {
      data_sources: dataSources.filter(Boolean),
      data_sources_detail: metaSourcesObj
    }
  });

  return unified;
}

function validateOutput(iso2List, byIso2) {
  const issues = [];
  for (const id of iso2List) {
    const row = byIso2[id];
    if (!row || !row.economic) {
      issues.push(`Missing unified row for ${id}`);
      continue;
    }
    const e = row.economic;
    const d = row.digital;
    const hasAny =
      e.gdp_per_capita != null || e.consumption_per_capita != null || d?.financial_inclusion != null;
    if (!hasAny) issues.push(`Sparse economic values for ${id} (${row.country_name})`);
  }
  return issues;
}

async function main() {
  mkdirSync(PROCESSED_DIR, { recursive: true });
  const registry = loadRegistry();
  console.log(`ETL registry: ${(registry.datasets || []).length} dataset entries`);

  const iso2to3 = loadIso2Map();
  const appCountries = loadAppCountries();

  const mpoGdpPath = join(RAW, 'WB_MPO_NYGDPMKTPCD.csv');
  const mpoGovPath = join(RAW, 'WB_MPO_NECONGOVTKN.csv');
  const wdiConsPath = join(RAW, 'WB_WDI_NE_CON_PCAP_PP_KD.csv');
  const wdiPliPath = join(RAW, 'WB_WDI_PA_NUS_GDP_PLI.csv');
  const wdiPrivPath = join(RAW, 'WB_WDI_PA_NUS_PRVT_PLI.csv');
  const findexPath = join(RAW, 'GlobalFindexDatabase2025.csv');

  const [mpoGdpRows, mpoGovRows, wdiCons, wdiPli, wdiPriv, findexRows] = await Promise.all([
    readCsvRecords(mpoGdpPath),
    readCsvRecords(mpoGovPath),
    readCsvRecords(wdiConsPath),
    readCsvRecords(wdiPliPath),
    readCsvRecords(wdiPrivPath),
    readCsvRecords(findexPath)
  ]);

  const mpoByIso = buildMpoLatestByIso3(mpoGdpRows, 'WB_MPO_NYGDPMKTPCD');
  const govByIso = buildMpoLatestByIso3(mpoGovRows, 'WB_MPO_NECONGOVTKN');
  const wdiByIso = buildWdiByIso3([...wdiCons, ...wdiPli, ...wdiPriv]);
  const findexByIso = buildFindexByIso3(findexRows);

  const excelByCountryNorm = readExcelSupplements(RAW);

  /** @type {Record<string, object>} */
  const countries = {};
  /** @type {Record<string, object>} */
  const byIso2 = {};

  for (const c of appCountries) {
    const iso2 = String(c.id).toUpperCase();
    const iso3 = iso2to3[iso2];
    if (!iso3) {
      console.warn(`No ISO3 mapping for ${iso2}, skip`);
      continue;
    }
    const unified = buildUnifiedForCountry(
      iso3,
      iso2,
      c.name,
      c,
      mpoByIso.get(iso3) ?? null,
      wdiByIso.get(iso3) ?? null,
      findexByIso.get(iso3) ?? null,
      govByIso.get(iso3) ?? null,
      excelByCountryNorm
    );
    countries[c.name] = unified;
    byIso2[iso2] = unified;
  }

  const issues = validateOutput(
    appCountries.map((x) => String(x.id).toUpperCase()),
    byIso2
  );
  if (issues.length) console.warn('Validation warnings:\n', issues.join('\n'));

  const payload = handleMissingValues({
    version: 2,
    schema: 'unified_country_intelligence',
    generatedAt: new Date().toISOString(),
    registry: (registry.datasets || []).filter((d) => d.processor !== 'skip').map((d) => d.file),
    countries,
    byIso2,
    byCountryName: countries,
    validationWarnings: issues
  });

  const json = JSON.stringify(payload, null, 2);
  writeFileSync(OUT_FILE, json, 'utf-8');
  console.log('Wrote', OUT_FILE);
  mkdirSync(ROOT_PROCESSED_DIR, { recursive: true });
  writeFileSync(ROOT_OUT_FILE, json, 'utf-8');
  console.log('Wrote', ROOT_OUT_FILE);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
