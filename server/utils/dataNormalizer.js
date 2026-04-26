/**
 * Normalization helpers for ETL (no I/O). Prefer composing with dataMapper for country keys.
 */

export { normalizeCountryName, parseNumeric, extractLatestValue as extractLatestYearValue, convertUnits } from './dataMapper.js';

/**
 * Replace undefined with null recursively for JSON-safe output.
 * @param {unknown} v
 * @returns {unknown}
 */
export function handleMissingValues(v) {
  if (v === undefined) return null;
  if (v === null) return null;
  if (Array.isArray(v)) return v.map(handleMissingValues);
  if (typeof v === 'object') {
    /** @type {Record<string, unknown>} */
    const o = {};
    for (const [k, val] of Object.entries(v)) {
      o[k] = handleMissingValues(val);
    }
    return o;
  }
  return v;
}

/**
 * Light unit normalization for stored scalars.
 * @param {{ value: number | null; kind: 'ratio01_to_percent' | 'identity' }} p
 * @returns {number | null}
 */
export function unifyUnits(p) {
  if (p.value == null || !Number.isFinite(p.value)) return null;
  if (p.kind === 'ratio01_to_percent') {
    const x = p.value <= 1.001 ? p.value * 100 : p.value;
    return Math.max(0, Math.min(100, Math.round(x * 1000) / 1000));
  }
  return p.value;
}
