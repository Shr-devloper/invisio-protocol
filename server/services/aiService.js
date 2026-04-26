import OpenAI from 'openai';

const GROQ_BASE = 'https://api.groq.com/openai/v1';

let client = null;

function getClient() {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    throw new Error('GROQ_API_KEY is not configured');
  }
  if (!client) {
    client = new OpenAI({ apiKey: key, baseURL: GROQ_BASE });
  }
  return client;
}

function getModel() {
  return process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
}

/**
 * @param {string} userText
 * @param {string[]} taxonomyNames - skill names from dataset (for model grounding)
 * @returns {Promise<{ skills: { name: string; evidence: string; confidence: number }[] }>}
 */
export async function extractStructuredSkills(userText, taxonomyNames) {
  const sampleNames = taxonomyNames.slice(0, 60).join(', ');
  const system = `You are the INVISIO Protocol Skills Signal Engine. Your job is to read informal career stories and list observable skills.
Rules:
- Output ONLY valid minified JSON. No markdown, no code fences, no commentary.
- Schema: {"skills":[{"name":string,"evidence":string,"confidence":number}]}
- "name" should align when possible to these canonical areas (or close synonyms): ${sampleNames}
- "evidence" is a short quote or paraphrase from the user text supporting the skill.
- "confidence" is 0-100 integer representing how sure you are the skill is present.
- Extract 3-10 distinct skills. Avoid duplicates.
- If the text is empty or unusable, return {"skills":[]}.`;

  const user = `User story (verbatim):\n${userText}`;

  const completion = await getClient().chat.completions.create({
    model: getModel(),
    temperature: 0.2,
    max_tokens: 1200,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  });

  const text = completion.choices[0]?.message?.content?.trim() ?? '';
  const json = safeParseJsonObject(text);
  if (!json || !Array.isArray(json.skills)) {
    throw new Error('AI returned invalid skills JSON');
  }

  const skills = json.skills
    .map((s) => ({
      name: String(s.name || '').trim(),
      evidence: String(s.evidence || '').trim(),
      confidence: Math.min(100, Math.max(0, Number(s.confidence) || 0))
    }))
    .filter((s) => s.name.length > 0);

  return { skills };
}

/**
 * @param {string} raw
 * @returns {Record<string, unknown> | null}
 */
function safeParseJsonObject(raw) {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

/**
 * Suggest 3-6 "future-proof" skill names to explore, given current mapped skill ids
 * @param {string} userNarrative
 * @param {string[]} currentTaxonomyNames
 * @param {string[]} seedSkillNamesFromDataset
 * @returns {Promise<string[]>}
 */
export async function suggestFutureProofFocus(userNarrative, currentTaxonomyNames, seedSkillNamesFromDataset) {
  const system = `You help workers reduce automation exposure by naming adjacent, high-trust or systems-level capabilities.
Output ONLY minified JSON: {"items":[{"title":string,"rationale":string}]}
- 3 to 5 items. Short titles. Rationale one sentence, grounded in the user's text when possible.`;

  const user = `User story:\n${userNarrative}\n\nCurrent mapped skills: ${currentTaxonomyNames.join('; ')}\n\nCandidate capability pool (inspire; do not invent employers): ${seedSkillNamesFromDataset.slice(0, 40).join(', ')}`;

  const completion = await getClient().chat.completions.create({
    model: getModel(),
    temperature: 0.35,
    max_tokens: 800,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  });

  const text = completion.choices[0]?.message?.content?.trim() ?? '';
  const json = safeParseJsonObject(text);
  if (!json || !Array.isArray(json.items)) {
    return [];
  }
  return json.items
    .map((i) => ({
      title: String(i.title || '').trim(),
      rationale: String(i.rationale || '').trim()
    }))
    .filter((i) => i.title.length > 0);
}

export function resetAiClientForTests() {
  client = null;
}
