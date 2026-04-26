import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { onVoicesReady, pickVoiceForLocale } from '../utils/speechVoices.js';

/**
 * Renders human summary with optional soft emphasis on first line of each block.
 * @param {string} text
 */
function FormattedSummary({ text }) {
  if (!text) return null;
  const blocks = text.split(/\n\n/);
  return (
    <div className="space-y-4 text-left">
      {blocks.map((block, i) => {
        const lines = block.split('\n').filter((l) => l.trim().length);
        if (!lines.length) return null;
        const isBullet = (l) => l.trim().startsWith('•') || l.trim().startsWith('-');
        const bul = lines.filter(isBullet);
        if (bul.length > 0 && !isBullet(lines[0])) {
          return (
            <div key={i} className="space-y-2">
              <p className="text-[15px] font-semibold leading-[1.7] text-slate-800">
                {lines[0]}
              </p>
              <ul className="list-none space-y-2 pl-0 text-[15px] leading-relaxed text-slate-700">
                {bul.map((l, j) => (
                  <li key={j} className="flex gap-2.5 pl-0.5">
                    <span className="shrink-0 text-brand-purple">•</span>
                    <span>{l.replace(/^[•-]\s*/, '').trim()}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        if (lines.every(isBullet)) {
          return (
            <ul key={i} className="list-none space-y-2 pl-0 text-[15px] leading-relaxed text-slate-700">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-2.5 pl-0.5">
                  <span className="shrink-0 text-brand-purple">•</span>
                  <span>{l.replace(/^[•-]\s*/, '').trim()}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p
            key={i}
            className={`text-[15px] leading-[1.7] text-slate-600 ${i === 0 ? 'font-medium text-slate-800' : ''}`}
          >
            {block}
          </p>
        );
      })}
    </div>
  );
}

/**
 * @param {{ open: boolean; onClose: () => void; summary?: string; summaryEn?: string; summaryLocal?: string; voiceLocale?: string; language?: string; loading: boolean; error: string | null }} props
 */
export function HumanSummaryModal({
  open,
  onClose,
  summary = '',
  summaryEn,
  summaryLocal,
  voiceLocale = 'en-US',
  language: languageCode,
  loading,
  error
}) {
  const titleId = useId();
  const closeRef = useRef(null);
  const [displayEn, setDisplayEn] = useState(false);
  const [tts, setTts] = useState(/** @type {'idle' | 'play' | 'pause'} */ ('idle'));
  const [voices, setVoices] = useState(/** @type {SpeechSynthesisVoice[]} */ ([]));

  const en = (() => {
    const raw = summaryEn != null && String(summaryEn).trim() ? summaryEn : summary;
    return (raw || '').trim();
  })();
  const local = (() => {
    if (summaryLocal != null && String(summaryLocal).trim()) return String(summaryLocal).trim();
    return en;
  })();
  const hasBoth = en.length > 0 && local.length > 0 && en !== local;
  const textShown = hasBoth && !displayEn ? local : en;
  const ttsText = hasBoth ? local : local || en;

  useEffect(() => {
    if (!open) return;
    return onVoicesReady(voiceLocale, setVoices);
  }, [open, voiceLocale]);

  useEffect(() => {
    if (!open) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setTts('idle');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  if (typeof document === 'undefined') return null;

  const runListen = (mode) => {
    if (!('speechSynthesis' in window) || !ttsText) return;
    if (mode === 'stop') {
      window.speechSynthesis.cancel();
      setTts('idle');
      return;
    }
    if (mode === 'pause' && tts === 'play') {
      window.speechSynthesis.pause();
      setTts('pause');
      return;
    }
    if (mode === 'play' && tts === 'pause') {
      try {
        window.speechSynthesis.resume();
        setTts('play');
        return;
      } catch {
        setTts('idle');
      }
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(ttsText);
    u.rate = 0.95;
    u.pitch = 1;
    const v = pickVoiceForLocale(voiceLocale, voices);
    if (v) {
      u.voice = v;
      u.lang = v.lang || voiceLocale;
    } else {
      u.lang = voiceLocale;
    }
    u.onend = () => setTts('idle');
    u.onerror = () => setTts('idle');
    window.speechSynthesis.speak(u);
    setTts('play');
  };

  const copy = async () => {
    if (!textShown) return;
    try {
      await navigator.clipboard.writeText(textShown);
    } catch {
      // eslint-disable-next-line no-alert
      alert('Could not copy to clipboard');
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center sm:p-6"
        >
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            aria-label="Close"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative z-[101] max-h-[min(90vh,720px)] w-full max-w-lg overflow-hidden rounded-3xl border border-white/70 bg-gradient-to-b from-white to-slate-50/95 p-0 shadow-2xl"
          >
            <div className="bg-gradient-to-r from-brand-pink/10 via-white to-brand-purple/10 px-5 py-4 sm:px-6 sm:py-5">
              <h2 id={titleId} className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                Simple explanation
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Plain language from your full analysis, adapted to the language you chose for reading aloud.
              </p>
              {languageCode && (
                <p className="mt-1 text-xs font-mono text-slate-400">
                  {voiceLocale} · {languageCode}
                </p>
              )}
            </div>
            {hasBoth && (
              <div className="flex border-b border-slate-100/80 px-5 py-2 sm:px-6">
                <button
                  type="button"
                  onClick={() => setDisplayEn(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    !displayEn ? 'bg-brand-purple/10 text-brand-purple' : 'text-slate-500'
                  }`}
                >
                  Local
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayEn(true)}
                  className={`ml-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    displayEn ? 'bg-brand-purple/10 text-brand-purple' : 'text-slate-500'
                  }`}
                >
                  English
                </button>
              </div>
            )}
            <div className="max-h-[50vh] overflow-y-auto border-t border-slate-100/80 px-5 py-4 sm:px-6 sm:py-5">
              {loading && <p className="text-sm text-slate-500">Putting that into words…</p>}
              {error && <p className="text-sm text-rose-600">{error}</p>}
              {!loading && !error && textShown && <FormattedSummary text={textShown} />}
            </div>
            <div className="flex flex-col gap-2 border-t border-slate-100/80 bg-white/60 px-5 py-4 sm:px-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={copy}
                  disabled={!textShown}
                  className="rounded-2xl bg-grad-cta px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition enabled:hover:scale-[1.02] enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Copy
                </button>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => runListen('play')}
                    disabled={!ttsText || !('speechSynthesis' in window)}
                    className="rounded-2xl border border-brand-purple/30 bg-white px-3 py-2.5 text-sm font-semibold text-brand-purple transition hover:bg-brand-purple/5 disabled:cursor-not-allowed disabled:opacity-40"
                    title="Listen to guidance in your local summary voice"
                  >
                    🔊 Listen to guidance
                  </button>
                  {tts === 'play' && (
                    <button
                      type="button"
                      onClick={() => runListen('pause')}
                      className="rounded-2xl border border-slate-200/90 px-3 py-2.5 text-sm text-slate-700"
                    >
                      Pause
                    </button>
                  )}
                  {tts === 'pause' && (
                    <button
                      type="button"
                      onClick={() => runListen('play')}
                      className="rounded-2xl border border-slate-200/90 px-3 py-2.5 text-sm text-slate-700"
                    >
                      Resume
                    </button>
                  )}
                  {(tts === 'play' || tts === 'pause') && (
                    <button
                      type="button"
                      onClick={() => runListen('stop')}
                      className="rounded-2xl border border-rose-200/90 px-3 py-2.5 text-sm text-rose-800"
                    >
                      Stop
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
