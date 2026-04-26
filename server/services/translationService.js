import { createHash } from 'node:crypto';
import OpenAI from 'openai';
import { primaryLanguageCode } from './languageConfigService.js';

const GROQ_BASE = 'https://api.groq.com/openai/v1';

let openai = null;
/** @type {Map<string, string>} */
const memoryCache = new Map();
const MAX_CACHE = 500;

function cacheKey(targetLang, text) {
  const h = createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 32);
  return `${primaryLanguageCode(targetLang)}::${h}`;
}

function evictIfNeeded() {
  if (memoryCache.size < MAX_CACHE) return;
  const it = memoryCache.keys();
  const first = it.next();
  if (!first.done) memoryCache.delete(first.value);
}

function getGroq() {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    throw new Error('GROQ_API_KEY is not configured');
  }
  if (!openai) {
    openai = new OpenAI({ apiKey: key, baseURL: GROQ_BASE });
  }
  return openai;
}

function getLlmModel() {
  return process.env.GROQ_TRANSLATE_MODEL || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
}

/**
 * @param {string} text
 * @param {string} targetLang — ISO 639-1 or BCP-47
 * @returns {Promise<string>}
 */
async function translateWithLlm(text, targetLang) {
  const client = getGroq();
  const p = primaryLanguageCode(targetLang);
  const region = targetLang.includes('-') ? targetLang : null;
  const spec = region
    ? `The target locale is ${region} (use natural phrasing and vocabulary for that region).`
    : `Use a natural, fluent register for the language (ISO 639-1: ${p}).`;
  const system = `You are an expert career-guidance translator. ${spec}
Output ONLY the translated text. Preserve:
- every line break, paragraph, and list bullet (• or -) exactly;
- any numbers, percentages, and job titles where they must stay recognizable;
- a warm, story-forward tone; do not add disclaimers, headers, or code fences.`;

  const user = `Translate the following from English to the language identified by: "${targetLang}" (primary: ${p}).\n\n${text}`;

  const completion = await client.chat.completions.create({
    model: getLlmModel(),
    temperature: 0.2,
    max_tokens: 8192,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  });
  return (completion.choices[0]?.message?.content || '').trim();
}

/**
 * Maps our codes to libretranslate target codes.
 * @param {string} targetLang
 */
function libreTargetCode(targetLang) {
  const p = primaryLanguageCode(targetLang);
  if (p === 'nb') return 'no';
  return p;
}

/**
 * @param {string} text
 * @param {string} targetLang
 * @returns {Promise<string>}
 */
async function translateWithLibre(text, targetLang) {
  const base = (process.env.LIBRETRANSLATE_URL || 'https://libretranslate.com').replace(/\/$/, '');
  const key = process.env.LIBRETRANSLATE_API_KEY || undefined;
  const target = libreTargetCode(targetLang);
  const body = {
    q: text,
    source: 'en',
    target,
    format: 'text'
  };
  if (key) body.api_key = key;

  const res = await fetch(`${base}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`LibreTranslate failed: ${res.status} ${t.slice(0, 200)}`);
  }
  const json = await res.json();
  if (json?.translatedText) return String(json.translatedText).trim();
  throw new Error('LibreTranslate returned no translatedText');
}

/**
 * @returns {'llm' | 'libre' | 'auto'}
 */
function providerMode() {
  const p = (process.env.TRANSLATION_PROVIDER || 'auto').toLowerCase();
  if (p === 'llm' || p === 'libre' || p === 'auto') return p;
  return 'auto';
}

/**
 * Pluggable translation: LLM (Groq) and/or free LibreTranslate; in-memory cache.
 * @param {string} text
 * @param {string} targetLang
 * @returns {Promise<string>}
 */
export async function translateText(text, targetLang) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    return '';
  }
  if (!targetLang) {
    return text;
  }
  const tNorm = primaryLanguageCode(targetLang);
  if (tNorm === 'en') {
    return text;
  }

  const k = cacheKey(targetLang, text);
  if (memoryCache.has(k)) {
    return memoryCache.get(k);
  }

  const mode = providerMode();
  const hasGroq = !!process.env.GROQ_API_KEY;

  const attemptOrder = (() => {
    if (mode === 'llm') return /** @type {('llm' | 'libre')[]} */ (['llm']);
    if (mode === 'libre') return ['libre'];
    if (hasGroq) return ['llm', 'libre'];
    return ['libre'];
  })();

  let out = null;
  /** @type {Error | null} */
  let lastErr = null;
  for (const step of attemptOrder) {
    try {
      if (step === 'llm') {
        out = await translateWithLlm(text, targetLang);
      } else {
        out = await translateWithLibre(text, targetLang);
      }
      if (out) break;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }

  if (!out) {
    throw lastErr || new Error('Translation failed');
  }

  evictIfNeeded();
  memoryCache.set(k, out);
  return out;
}

/**
 * @param {() => void} [fn] — optional hook for tests
 */
export function clearTranslationCache() {
  memoryCache.clear();
}

export function getTranslationCacheSize() {
  return memoryCache.size;
}
