import { loadJsonData } from '../utils/dataLoader.js';
import { round1, clamp } from '../utils/scoring.js';
import { labelWorkChannelMix } from './careerService.js';

let jobsCache = null;
let wagesCache = null;
let sectorsCache = null;

async function getJobs() {
  if (!jobsCache) {
    jobsCache = await loadJsonData('jobs.json');
  }
  return jobsCache;
}
async function getWages() {
  if (!wagesCache) {
    wagesCache = await loadJsonData('wages.json');
  }
  return wagesCache;
}
async function getSectors() {
  if (!sectorsCache) {
    sectorsCache = await loadJsonData('sectors.json');
  }
  return sectorsCache;
}

/**
 * @param {Set<string>} userSkillIds
 * @param {string[]} required
 */
function overlapScore(userSkillIds, required) {
  if (!required.length) return 0;
  let hit = 0;
  for (const r of required) {
    if (userSkillIds.has(r)) hit += 1;
  }
  return hit / required.length;
}

const TYPE_ALIAS = {
  shift: 'formal',
  hybrid: 'formal',
  field: 'formal',
  full_time: 'formal',
  part_time: 'formal',
  remote: 'formal',
  offshore: 'formal',
  apprentice: 'training',
  maquila: 'formal',
  bpo: 'formal',
  m_pesa: 'gig',
  ecommerce: 'gig',
  export_garment: 'formal',
  agri_sm: 'self_employed',
  informal_transition: 'gig',
  agro_industry: 'formal',
  suez: 'formal',
  refugee_econ: 'gig',
  export_mfg: 'formal',
  export: 'formal',
  bpo: 'formal'
};

/**
 * @param {string} t
 */
function normType(t) {
  return TYPE_ALIAS[t] || t;
}

/**
 * @param {string[]} jobTypes
 * @param {string[]} countryTypes
 */
function typeFitScore(jobTypes, countryTypes) {
  const cset = new Set(countryTypes.map(normType));
  let score = 0;
  for (const t of jobTypes) {
    const n = normType(t);
    if (cset.has(n) || cset.has(t)) score += 1;
  }
  return jobTypes.length ? score / jobTypes.length : 0;
}

/**
 * @param {object} w
 * @param {string} sym
 * @param {string} code
 * @param {boolean} isPppUsd
 */
function formatRange(w, sym, code, isPppUsd) {
  if (!w) return { display: '—', min: null, max: null, median: null, ppp: isPppUsd };
  if (isPppUsd) {
    const k = (n) => n.toLocaleString('en-US');
    return {
      min: w.min,
      max: w.max,
      median: w.median,
      ppp: true,
      display: `PPP (USD) $${k(w.min)} – $${k(w.max)} (modeled)`,
      note: 'Earnings scale from US reference and country laborEarningsIndex; spot rates differ.'
    };
  }
  const k = (n) => (code === 'IN' ? n.toLocaleString('en-IN') : n.toLocaleString('en-US'));
  return {
    min: w.min,
    max: w.max,
    median: w.median,
    ppp: false,
    display: `${sym}${k(w.min)} – ${sym}${k(w.max)}${w.ote ? ' (+ variable comp)' : ''}`,
    note: w.ote
      ? 'On-target earnings may apply; local norms vary by employer.'
      : 'Indicative band from structured data; confirm locally.'
  };
}

/**
 * @param {object} usdBand - US $ wage row
 * @param {number} index - laborEarningsIndex
 */
function pppFromUs(usdBand, index) {
  return {
    min: Math.max(0, Math.round(usdBand.min * index)),
    max: Math.max(0, Math.round(usdBand.max * index)),
    median: Math.max(0, Math.round(usdBand.median * index))
  };
}

/**
 * @param {string[]} userSkillIds
 * @param {object} country
 */
export async function matchOpportunities(userSkillIds, country) {
  const [jobsData, wagesData, sectorsData] = await Promise.all([getJobs(), getWages(), getSectors()]);

  const userSet = new Set(userSkillIds);
  const wageKey = country.wageKey;
  const sym = country.currencySymbol;
  const opTypes = country.opportunityTypes || [];
  const keySectors = new Set(country.key_sectors || []);
  const inform = country.informal_employment_rate ?? 0.3;
  const refGdp = country.economicSignals?.referenceGdpPppUsd || 65000;
  const gdpRatio = country.gdp_per_capita / refGdp;
  const prosperity = country.prosperityIndex != null ? country.prosperityIndex : clamp(1 + gdpRatio, 0.35, 1.35);
  const finShare = (country.realFinancialInclusionPct ?? 45) / 100;
  const internetShare = clamp((country.realInternetAccessPct ?? 42) / 100, 0.05, 1);

  const opportunities = [];
  const sectorById = new Map(sectorsData.sectors.map((s) => [s.id, s]));

  for (const job of jobsData.jobs) {
    const baseMatch = overlapScore(userSet, job.requiredSkillIds);
    const sector = sectorById.get(job.sectorId);
    const growth = sector?.growthOutlook ?? 'flat';
    const sectorKeyBoost = (job.industryIds || []).some((iid) => keySectors.has(iid)) ? 0.12 : 0;
    const consBoost =
      country.realConsumptionPerCapitaPpp != null
        ? clamp(0.12 + 0.22 * Math.log10(country.realConsumptionPerCapitaPpp + 120), 0.05, 0.35)
        : 0;
    const gdpFactor = 0.5 + 0.5 * clamp(0.55 + 0.45 * prosperity + consBoost, 0.5, 1.25);

    const demandIndex = round1(
      clamp(
        (job.baseDemand * (sector?.demandIndex ?? 0.65) * gdpFactor + baseMatch) / 2 +
          sectorKeyBoost * 0.2 +
          inform * 0.08 * typeFitScore(job.types, ['gig', 'self_employed']) +
          finShare * 0.06 * typeFitScore(job.types, ['gig', 'remote', 'self_employed']) +
          internetShare * 0.055 * typeFitScore(job.types, ['remote', 'gig']),
        0,
        1
      ) * 100,
      0
    );

    const wageRow = wagesData.wages.find((w) => w.jobId === job.id);
    let raw = wageRow?.[wageKey];
    let ppp = wageKey === 'PPP' || !raw;
    if (ppp && wageRow?.US) {
      raw = pppFromUs(wageRow.US, country.laborEarningsIndex ?? 0.2);
    }
    const salary = formatRange(raw, sym, country.id, ppp);

    const typeOverlap = typeFitScore(job.types, opTypes) * 100;

    const digitalGigLift =
      finShare * (6 * typeFitScore(job.types, ['remote', 'gig']) + 3 * (job.workArrangements?.gig ? 1 : 0.3)) +
      internetShare * (5 * typeFitScore(job.types, ['remote', 'gig']) + 2 * (job.workArrangements?.gig ? 1 : 0.25));

    const matchScore = round1(
      baseMatch * 50 +
        (sector?.demandIndex ?? 0.6) * 18 * gdpFactor +
        (growth === 'up' ? 10 : growth === 'flat' ? 4 : 0) +
        typeOverlap * 0.2 +
        sectorKeyBoost * 12 +
        inform * 5 * (job.workArrangements?.gig ? 0.3 : 0.1) +
        digitalGigLift,
      1
    );

    let demand = 'low';
    if (demandIndex >= 68) demand = 'high';
    else if (demandIndex >= 52) demand = 'medium';

    const growthKey = growth === 'up' ? 'up' : growth === 'down' ? 'down' : 'flat';
    const growthLabel = country.labels?.growth?.[growthKey] || growth;

    const workChannels = labelWorkChannelMix(job, country);

    opportunities.push({
      jobId: job.id,
      role: job.title,
      sector: sector?.name ?? job.sectorId,
      industryIds: job.industryIds || [],
      matchScore: Math.min(100, matchScore),
      demandLevel: demand,
      demandLabel: country.labels?.demand?.[demand] || demand,
      demandIndex,
      growthOutlook: growth,
      growthLabel,
      salary,
      types: job.types,
      typeFit: typeOverlap / 100,
      workArrangements: job.workArrangements,
      workChannels
    });
  }

  opportunities.sort((a, b) => b.matchScore - a.matchScore);

  return { opportunities: opportunities.slice(0, 6), allRanked: opportunities };
}

export function buildGrowthPath(matched) {
  const top = matched.slice(0, 3);
  const phases = [
    { phase: '0–3 mo', title: 'Signal clarity', body: 'Document outcomes tied to your matched roles.' },
    { phase: '3–9 mo', title: 'Credential depth', body: 'Close gaps on the highest-weight missing skills in target roles.' },
    { phase: '9–18 mo', title: 'Market proof', body: 'Ship a portfolio, internal transfer, or paid project in top sectors.' }
  ];
  if (top[0]) {
    phases[0] = {
      ...phases[0],
      body: `Anchor proof around "${top[0].role}" outcomes relevant to your story.`
    };
  }
  if (top[1]) {
    phases[1] = {
      ...phases[1],
      body: `Compare "${top[0].role}" vs "${top[1].role}" requirements and target one skill bridge.`
    };
  }
  return { timeline: phases };
}

export function clearOpportunityCache() {
  jobsCache = null;
  wagesCache = null;
  sectorsCache = null;
}
