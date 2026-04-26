import countryFallback from '../data/countryFallback.json';

const base = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/$/, '')
  : '/api';

/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
export async function apiFetch(path, init) {
  const url = path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {})
    }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err.error || res.statusText || 'Request failed';
    throw new Error(msg);
  }
  return res.json();
}

/**
 * @param {string} userStory
 * @param {string} country
 */
export function analyzeProfile(userStory, country) {
  return apiFetch('/analyze', { method: 'POST', body: JSON.stringify({ userStory, country }) });
}

/**
 * @param {object} extraction
 * @param {string} country
 * @param {string} [userStory]
 * @param {string} [profileId]
 */
export function reframeAnalysis(extraction, country, userStory, profileId) {
  return apiFetch('/reframe', {
    method: 'POST',
    body: JSON.stringify({ extraction, country, userStory, profileId })
  });
}

/**
 * @param {string} id
 */
export function getProfile(id) {
  return apiFetch(`/profile/${id}`);
}

/**
 * Fetches from API; if the dev server is not running, uses bundled countries so the form still loads.
 */
export async function getCountries() {
  try {
    return await apiFetch('/config/countries');
  } catch {
    return countryFallback;
  }
}

/**
 * Localized plain-language summary (English generated, then translated per country / override).
 * @param {object} result — same object as `result` from /analyze
 * @param {{ displayLanguage?: string; country?: string }} [opts]
 */
export function fetchHumanSummary(result, opts = {}) {
  return apiFetch('/summarize', {
    method: 'POST',
    body: JSON.stringify({
      result,
      displayLanguage: opts.displayLanguage ?? 'auto',
      country: opts.country
    })
  });
}
