import { loadJsonData } from '../utils/dataLoader.js';
import { clamp, round1 } from '../utils/scoring.js';

let companiesCache = null;
let pathwaysCache = null;
let companyTypesCache = null;

async function getCompaniesData() {
  if (!companiesCache) {
    companiesCache = await loadJsonData('companies.json');
  }
  return companiesCache;
}
async function getPathwaysData() {
  if (!pathwaysCache) {
    pathwaysCache = await loadJsonData('applicationPathways.json');
  }
  return pathwaysCache;
}
async function getCompanyTypesData() {
  if (!companyTypesCache) {
    companyTypesCache = await loadJsonData('companyTypes.json');
  }
  return companyTypesCache;
}

function demandLevelFromHiring(hp) {
  if (hp >= 70) return 'High';
  if (hp >= 45) return 'Medium';
  return 'Low';
}

/**
 * @param {object} country
 */
function informalBand(country) {
  const inf = country.informal_employment_rate ?? 0.25;
  if (inf >= 0.45) return 'high';
  if (inf >= 0.25) return 'mid';
  return 'low';
}

/**
 * @param {object} pwData
 * @param {object} country
 */
function selectPathway(pwData, country) {
  const inf = country.informal_employment_rate ?? 0;
  const neet = country.youth_neet_rate ?? 0;
  const ig = country.income_group || '';
  const ordered = [...(pwData.pathways || [])].sort(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0)
  );
  for (const p of ordered) {
    if (p.id === 'default') continue;
    const w = p.when || {};
    let ok = true;
    if (w.min_informal != null && inf < w.min_informal) ok = false;
    if (w.max_informal != null && inf > w.max_informal) ok = false;
    if (w.min_youth_neet != null && neet < w.min_youth_neet) ok = false;
    if (w.income_groups?.length && !w.income_groups.includes(ig)) ok = false;
    if (ok) return p;
  }
  return ordered.find((p) => p.id === 'default') || { steps: [] };
}

/**
 * @param {string[]} gaps
 * @param {object} country
 * @param {string} topIndustry
 */
function buildImprovementPlan(gaps, country, topIndustry) {
  const steps = [];
  for (const g of gaps.slice(0, 3)) {
    steps.push(
      `Close the gap on “${g}”: add one artifact (sample, short project, or certificate) tied to ${topIndustry} in ${country.name}.`
    );
  }
  if ((country.informal_employment_rate ?? 0) > 0.45) {
    steps.push(
      'Prioritize verifiable micro-experience: paid trial, signed volunteer block, or dated client reference.'
    );
  } else {
    steps.push('Add a recognized short credential or employer-endorsed micro-credential for the strongest gap.');
  }
  steps.push('Use 5–10 targeted applications per cycle with follow-up dates—not open-ended mass apply.');
  return steps.slice(0, 6);
}

/**
 * @param {object} params
 */
export async function buildOpportunityIntelligence({
  mapped,
  unmapped,
  country,
  userSkillIds,
  skillCategories,
  industryBlock,
  topOpportunities
}) {
  const skillsData = await loadJsonData('skills.json');
  const jobsData = await loadJsonData('jobs.json');
  const bySkillId = new Map(skillsData.entries.map((e) => [e.id, e.name]));
  const userSet = new Set(userSkillIds);
  const cats = skillCategories.length ? skillCategories : ['digital'];
  const topIndustries = industryBlock?.industries ?? [];
  const topIndustryIds = new Set(topIndustries.map((i) => i.industryId));

  const industries = topIndustries.slice(0, 6).map((ind) => {
    const matchScore = clamp(
      (ind.hiringProbability / 100) * 0.55 + (ind.demandSignal / 100) * 0.45,
      0,
      1
    );
    const reason = `Explainable link: your ${cats.slice(0, 3).join(', ')} signals vs. ${ind.name} hiring signal in ${
      country.name
    } (context: ${(country.key_sectors || []).slice(0, 4).join(', ') || '—'}).`;
    return {
      name: ind.name,
      match_score: round1(matchScore, 2),
      demand_level: demandLevelFromHiring(ind.hiringProbability),
      reason
    };
  });

  const primaryIndustryName = industries[0]?.name ?? topIndustries[0]?.name ?? 'target sector';

  const ctData = await getCompanyTypesData();
  const band = informalBand(country);
  const companyTypes = [];
  for (const t of ctData.types) {
    let s = 0.12;
    for (const cat of cats) {
      s += t.weightByCategory?.[cat] ?? 0;
    }
    s /= Math.max(1, skillCategories.length);
    for (const iid of t.industryIds || []) {
      if (topIndustryIds.has(iid)) s += 0.12;
    }
    s *= t.weightByInformality?.[band] ?? 0.6;
    s = clamp(s, 0, 1);
    const label = t.hiring_probability_label || demandLevelFromHiring(s * 100);
    const reasonBase = t.reasonTemplate.replace(/\{countryName\}/g, country.name);
    const reason = `${reasonBase} ${
      s >= 0.5 ? ctData.companyTypeReasons.fit_high : ctData.companyTypeReasons.fit_medium
    }`;
    companyTypes.push({
      type: t.label,
      fit_score: round1(s, 2),
      hiring_probability: label,
      reason
    });
  }
  companyTypes.sort((a, b) => b.fit_score - a.fit_score);

  const compData = await getCompaniesData();
  const industryIdsFromJobs = new Set(
    (topOpportunities || []).flatMap((o) => o.industryIds || [])
  );
  let companies = (compData.companies || [])
    .filter((c) => c.country === country.id)
    .filter((c) => {
      for (const t of c.industry_tags || []) {
        if (industryIdsFromJobs.has(t) || topIndustryIds.has(t)) return true;
      }
      return topIndustryIds.has(c.sector);
    })
    .slice(0, 6)
    .map((c) => ({
      company_name: c.company_name,
      country: c.country,
      sector: c.sector,
      hiring_type: c.hiring_type
    }));
  if (companies.length === 0) {
    for (const c of compData.companies || []) {
      if (c.country === country.id) {
        companies.push({
          company_name: c.company_name,
          country: c.country,
          sector: c.sector,
          hiring_type: c.hiring_type
        });
        if (companies.length >= 4) break;
      }
    }
  }

  const pwData = await getPathwaysData();
  const path = selectPathway(pwData, country);
  const application_path = (path.steps || []).map((step) =>
    String(step)
      .replace(/\{countryName\}/g, country.name)
      .replace(/\{topIndustry\}/g, primaryIndustryName)
  );

  const skillMatch = topOpportunities.length
    ? topOpportunities
        .slice(0, 3)
        .reduce((a, o) => a + o.matchScore / 100, 0) / Math.min(3, topOpportunities.length)
    : 0.3;
  const demand = topOpportunities.length
    ? topOpportunities
        .slice(0, 3)
        .reduce((a, o) => a + o.demandIndex / 100, 0) / Math.min(3, topOpportunities.length)
    : 0.35;
  const avgConf = mapped.length
    ? mapped.reduce((a, m) => a + m.taxonomy.confidence, 0) / mapped.length / 100
    : 0.25;
  const expLevel = Math.min(1, mapped.length / 6) * avgConf;
  const readinessRaw = clamp(0.4 * skillMatch + 0.35 * demand + 0.25 * expLevel, 0, 1);
  const readinessScore = Math.round(100 * readinessRaw);
  let level = 'Developing';
  if (readinessScore >= 75) level = 'High';
  else if (readinessScore >= 45) level = 'Moderate';
  const explanation = `Index blends role fit (~${round1(
    skillMatch * 100,
    0
  )}%), local demand signal (~${round1(
    demand * 100,
    0
  )}%), and evidence density from your story (~${round1(
    expLevel * 100,
    0
  )}%). It is a planning signal, not a hiring guarantee.`;

  const requiredUnion = new Set();
  for (const op of (topOpportunities || []).slice(0, 2)) {
    const job = jobsData.jobs.find((j) => j.id === op.jobId);
    for (const rs of job?.requiredSkillIds || []) {
      if (!userSet.has(rs)) requiredUnion.add(rs);
    }
  }
  const skill_gaps = [...requiredUnion].map((id) => bySkillId.get(id) || id);
  for (const u of unmapped || []) {
    if (skill_gaps.length >= 8) break;
    skill_gaps.push(`Clarify or deepen evidence for: ${u.name}`);
  }
  if (skill_gaps.length === 0) {
    skill_gaps.push(`Deeper industry-specific evidence for ${primaryIndustryName} (tooling, customers, or outcomes).`);
  }

  const next_steps = buildImprovementPlan(skill_gaps, country, primaryIndustryName);

  return {
    industries,
    company_types: companyTypes.slice(0, 5),
    companies,
    application_path,
    readiness_score: {
      readiness_score: readinessScore,
      level,
      explanation
    },
    skill_gaps: skill_gaps.slice(0, 8),
    next_steps
  };
}

export function clearOpportunityIntelligenceCache() {
  companiesCache = null;
  pathwaysCache = null;
  companyTypesCache = null;
}
