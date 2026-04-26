const K = 'invisio:displayLanguage';

/**
 * @returns {string} — BCP-47 or ISO string, or 'auto' to follow country config
 */
export function getDisplayLanguage() {
  if (typeof sessionStorage === 'undefined') return 'auto';
  return sessionStorage.getItem(K) || 'auto';
}

/**
 * @param {string} code
 */
export function setDisplayLanguage(code) {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.setItem(K, code && code !== 'auto' ? code : 'auto');
}
