import { loadJsonData } from '../utils/dataLoader.js';
import { clamp, round1 } from '../utils/scoring.js';

let cache = null;

async function getIndustriesData() {
  if (!cache) {
    cache = await loadJsonData('industries.json');
  }
  return cache;
}

/**
 * @param {string[]} skillCategoryList
 * @param {object} country
 */
export async function scoreIndustriesForProfile(skillCategoryList, country) {
  const data = await getIndustriesData();
  const boostMap = data.skillCategoryToIndustryBoost || {};
  const keySectors = new Set(country.key_sectors || []);
  const cats = [...new Set(skillCategoryList)];

  const list = [];
  for (const ind of data.industries) {
    let s = (ind.baseHiringIndex ?? 0.5) * 40;
    for (const cat of cats) {
      const row = boostMap[cat];
      if (row && typeof row[ind.id] === 'number') {
        s += row[ind.id] * 22;
      }
    }
    for (const lid of ind.linkedSectorIds || []) {
      if (keySectors.has(lid)) s += 16;
    }
    const trend = ind.trend === 'up' ? 1.06 : ind.trend === 'down' ? 0.94 : 1;
    s *= trend;

    const informal = country.informal_employment_rate ?? 0.3;
    const hiringProb = clamp(
      (s / 100) * (0.75 + informal * 0.22) * (country.laborEarningsIndex > 0.12 ? 1 : 0.9),
      0.05,
      0.95
    );
    list.push({
      industryId: ind.id,
      name: ind.name,
      demandSignal: round1((s / 100) * 100, 0),
      hiringProbability: round1(hiringProb * 100, 0),
      trend: ind.trend ?? 'flat'
    });
  }

  list.sort((a, b) => b.hiringProbability - a.hiringProbability);
  return { industries: list.slice(0, 6) };
}

export function clearIndustryCache() {
  cache = null;
}
