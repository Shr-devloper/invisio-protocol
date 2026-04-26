import { loadJsonData } from '../utils/dataLoader.js';
import { bestKeywordScore, jaccardSimilarity, round1 } from '../utils/scoring.js';

let skillsCache = null;

async function getSkillsData() {
  if (!skillsCache) {
    skillsCache = await loadJsonData('skills.json');
  }
  return skillsCache;
}

/**
 * @param {string} aiSkillName
 * @param {{ id: string; name: string; category: string; keywords: string[] }[]} entries
 * @returns {{ id: string; name: string; category: string; matchScore: number }}
 */
function bestTaxonomyMatch(aiSkillName, entries) {
  let best = { id: '', name: '', category: '', matchScore: 0 };
  const n = aiSkillName.trim();
  for (const e of entries) {
    const nameScore = jaccardSimilarity(n, e.name);
    const kw = bestKeywordScore(n, e.keywords);
    const combined = nameScore * 0.55 + kw * 0.45;
    if (combined > best.matchScore) {
      best = { id: e.id, name: e.name, category: e.category, matchScore: combined };
    }
  }
  return best;
}

/**
 * @param {{ skills: { name: string; evidence: string; confidence: number }[] }} aiResult
 */
export async function mapSkillsToTaxonomy(aiResult) {
  const data = await getSkillsData();
  const entries = data.entries;
  const mapped = [];
  const unmapped = [];
  const threshold = 0.28;

  for (const s of aiResult.skills) {
    const m = bestTaxonomyMatch(s.name, entries);
    const entry = entries.find((e) => e.id === m.id);
    if (!entry || m.matchScore < threshold) {
      unmapped.push({
        name: s.name,
        evidence: s.evidence,
        rawConfidence: s.confidence,
        reason: m.matchScore < threshold ? 'below_taxonomy_match_threshold' : 'no_entry'
      });
      continue;
    }

    const taxonomyConf = round1(s.confidence * 0.45 + m.matchScore * 100 * 0.55, 1);
    mapped.push({
      name: s.name,
      evidence: s.evidence,
      rawConfidence: s.confidence,
      taxonomy: {
        id: entry.id,
        name: entry.name,
        category: entry.category,
        esco: entry.esco,
        confidence: Math.min(100, Math.max(0, taxonomyConf))
      }
    });
  }

  return { mapped, unmapped };
}

/**
 * @returns {Promise<string[]>}
 */
export async function getTaxonomyNames() {
  const data = await getSkillsData();
  return data.entries.map((e) => e.name);
}

export async function getAllSkillEntries() {
  const data = await getSkillsData();
  return data.entries;
}

export function clearSkillCache() {
  skillsCache = null;
}
