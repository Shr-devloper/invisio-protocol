/**
 * Jaccard similarity on tokenized lowercase strings
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function jaccardSimilarity(a, b) {
  const ta = new Set(
    a
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
  );
  const tb = new Set(
    b
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
  );
  if (ta.size === 0 && tb.size === 0) return 1;
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const x of ta) {
    if (tb.has(x)) inter += 1;
  }
  return inter / (ta.size + tb.size - inter);
}

/**
 * @param {string} needle
 * @param {string[]} hay
 * @returns {number} best score 0-1
 */
export function bestKeywordScore(needle, hay) {
  if (!hay?.length) return 0;
  let best = 0;
  for (const h of hay) {
    const s = jaccardSimilarity(needle, h);
    if (s > best) best = s;
    if (h.toLowerCase().includes(needle.toLowerCase()) && needle.length > 2) {
      best = Math.max(best, 0.65);
    }
  }
  return best;
}

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * @param {number} n
 * @param {number} [decimals=1]
 * @returns {number}
 */
export function round1(n, decimals = 1) {
  const p = 10 ** decimals;
  return Math.round(n * p) / p;
}
