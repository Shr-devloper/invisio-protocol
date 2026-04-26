/**
 * @param {string} [locale] — e.g. hi-IN, en-US, pt-BR
 * @param {SpeechSynthesisVoice[]} voices
 * @returns {SpeechSynthesisVoice | null}
 */
export function pickVoiceForLocale(locale, voices) {
  if (typeof window === 'undefined' || !voices?.length) return null;
  const want = (locale || 'en-US').replace('_', '-').trim();
  if (!want) {
    return voices.find((v) => /^en(-|$)/i.test(v.lang || '')) || voices[0];
  }
  const exact = voices.find((v) => (v.lang || '').toLowerCase() === want.toLowerCase());
  if (exact) return exact;
  const primary = want.split(/[-_]/)[0].toLowerCase();
  const prefix = voices.find((v) => (v.lang || '').toLowerCase().startsWith(primary));
  if (prefix) return prefix;
  return voices.find((v) => (v.lang || '').toLowerCase().startsWith('en')) || voices[0];
}

/**
 * @param {string} [_locale]
 * @param {(voices: SpeechSynthesisVoice[]) => void} onReady
 * @returns {() => void} — unsubscribe
 */
export function onVoicesReady(_locale, onReady) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onReady([]);
    return () => {};
  }
  const synth = window.speechSynthesis;
  const run = () => onReady(synth.getVoices());
  if (synth.getVoices().length) {
    run();
  }
  const handler = run;
  synth.addEventListener('voiceschanged', handler);
  return () => synth.removeEventListener('voiceschanged', handler);
}
