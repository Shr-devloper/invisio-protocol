import { loadJsonData } from '../utils/dataLoader.js';
import { clamp, round1 } from '../utils/scoring.js';

let autoCache = null;
let skillsCache = null;

async function getAutomation() {
  if (!autoCache) {
    autoCache = await loadJsonData('automation.json');
  }
  return autoCache;
}

async function getSkills() {
  if (!skillsCache) {
    skillsCache = await loadJsonData('skills.json');
  }
  return skillsCache;
}

function pickFutureProofFromDataset(uniqueSkillIds, skillEntries, country) {
  const owned = new Set(uniqueSkillIds);
  const byCategory = new Map();
  for (const e of skillEntries) {
    if (!byCategory.has(e.category)) byCategory.set(e.category, []);
    byCategory.get(e.category).push(e);
  }

  const ownedEntries = skillEntries.filter((e) => owned.has(e.id));
  const cats = new Set(ownedEntries.map((e) => e.category));
  const candidates = skillEntries
    .filter((e) => !owned.has(e.id))
    .map((e) => ({ e, categoryOverlap: cats.has(e.category) ? 1 : 0.5 }))
    .sort((a, b) => b.categoryOverlap - a.categoryOverlap);

  const suggestions = candidates.slice(0, 4).map((c) => ({
    skillId: c.e.id,
    name: c.e.name,
    category: c.e.category,
    rationale: c.categoryOverlap
      ? `Strengthens your ${c.e.category} profile for ${country.name} labor markets.`
      : `Adds resilient capability outside your current cluster (${country.laborRegion}).`
  }));
  return suggestions;
}

export async function buildRiskProfile(mappedSkills, country) {
  const [automation, skillsData] = await Promise.all([getAutomation(), getSkills()]);

  const byId = automation.factors.bySkillId;
  const catMult = automation.factors.byCategory;

  const perSkill = [];
  let sumW = 0;
  let sumRisk = 0;

  const gdpCap = country.gdp_per_capita ?? 1000;
  const resilience = clamp(0.88 + 0.22 * (Math.log10(gdpCap + 80) / 5.15), 0.82, 1.12);
  const growthPct = country.realGrowthRatePct ?? 0;
  const growthNudge = clamp(1 + growthPct / 220, 0.92, 1.08);
  const internetPct = country.realInternetAccessPct ?? 48;
  const internetStress = clamp(1 + 0.055 * (1 - clamp(internetPct, 5, 100) / 100), 1, 1.07);
  const agEm = country.realAgricultureEmphasis ?? 0;
  const agStress = clamp(1 + 0.045 * agEm, 1, 1.06);

  for (const m of mappedSkills) {
    const id = m.taxonomy.id;
    const base = byId[id]?.baseAutomationScore ?? 42;
    const cat = m.taxonomy.category;
    const mult = catMult[cat] ?? 1;
    const inform = country.informal_employment_rate ?? 0.2;
    const informalityNudge = 1 + 0.12 * (inform - 0.2);
    const calibrated = clamp(
      base *
        mult *
        (country.automationWeight ?? 1) *
        (country.riskCalibration ?? 1) *
        informalityNudge *
        resilience *
        growthNudge *
        internetStress *
        agStress,
      0,
      100
    );
    const w = m.taxonomy.confidence / 100;
    sumW += w;
    sumRisk += calibrated * w;
    perSkill.push({
      skillId: id,
      name: m.taxonomy.name,
      category: m.taxonomy.category,
      baseAutomationScore: base,
      adjustedAutomationScore: round1(calibrated, 1),
      status: calibrated >= 50 ? 'elevated' : 'stable',
      weight: round1(w, 2)
    });
  }

  const aggregate =
    sumW > 0 ? round1(sumRisk / sumW, 1) : round1(50 * (country.automationWeight ?? 1), 1);

  const safeSkills = perSkill.filter((p) => p.adjustedAutomationScore < 50);
  const riskySkills = perSkill.filter((p) => p.adjustedAutomationScore >= 50);

  const uniqueIds = [...new Set(mappedSkills.map((m) => m.taxonomy.id))];
  const datasetFutureProof = pickFutureProofFromDataset(uniqueIds, skillsData.entries, country);

  return {
    riskScorePercent: aggregate,
    automationExposureIndex: aggregate,
    perSkill,
    safeSkills: safeSkills.map((s) => ({ skillId: s.skillId, name: s.name, adjustedAutomationScore: s.adjustedAutomationScore })),
    riskySkills: riskySkills.map((s) => ({ skillId: s.skillId, name: s.name, adjustedAutomationScore: s.adjustedAutomationScore })),
    futureProofFromDataset: datasetFutureProof
  };
}

export function clearRiskCache() {
  autoCache = null;
  skillsCache = null;
}
