import { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getCountries } from '../utils/api';
import { LanguageControl } from '../components/LanguageControl';
import { getDisplayLanguage } from '../utils/displayLanguage';

export function InputPage() {
  const [text, setText] = useState('');
  const [country, setCountry] = useState('US');
  const [countries, setCountries] = useState([
    { id: 'US', name: 'United States' },
    { id: 'GB', name: 'United Kingdom' },
    { id: 'DE', name: 'Germany' },
    { id: 'IN', name: 'India' }
  ]);
  const [loading, setLoading] = useState(true);
  const [speechOn, setSpeechOn] = useState(false);
  const [sttOverrideTick, setSttOverrideTick] = useState(0);
  const [countryQuery, setCountryQuery] = useState('');
  const nav = useNavigate();
  const recRef = useRef(null);

  useEffect(() => {
    const onL = () => setSttOverrideTick((n) => n + 1);
    window.addEventListener('invisio:languagechange', onL);
    return () => window.removeEventListener('invisio:languagechange', onL);
  }, []);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.region && String(c.region).toLowerCase().includes(q))
    );
  }, [countries, countryQuery]);

  useEffect(() => {
    getCountries()
      .then((d) => {
        if (d.countries?.length) {
          setCountries(
            d.countries.map((c) => (typeof c === 'string' ? { id: c, name: c } : c))
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const speechLocaleForInput = useMemo(() => {
    const display = getDisplayLanguage();
    const row = countries.find((c) => c.id === country);
    const base = row?.i18n?.voice_locale;
    if (display === 'auto' || !display) {
      if (base && typeof base === 'string' && base.includes('-')) return base;
      return 'en-US';
    }
    const c0 = (display || '').toLowerCase().split(/[-_]/)[0];
    const m = { en: 'en-US', hi: 'hi-IN', pt: 'pt-BR', es: 'es-MX', de: 'de-DE', fr: 'fr-FR', bn: 'bn-IN' };
    if (m[c0]) return m[c0];
    if (base && typeof base === 'string' && base.includes('-')) return base;
    return 'en-US';
  }, [country, countries, sttOverrideTick]);

  const startDictation = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      // eslint-disable-next-line no-alert
      alert('Voice input is not supported in this browser.');
      return;
    }
    if (recRef.current) {
      recRef.current.stop();
      recRef.current = null;
      setSpeechOn(false);
      return;
    }
    const r = new SR();
    r.lang = speechLocaleForInput;
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => {
      const t = Array.from(e.results)
        .map((res) => res[0].transcript)
        .join(' ');
      if (!t) return;
      setText((prev) => (prev ? `${prev} ` : '') + t.trim());
    };
    r.onend = () => {
      setSpeechOn(false);
      recRef.current = null;
    };
    recRef.current = r;
    setSpeechOn(true);
    r.start();
  };

  const submit = () => {
    if (!text.trim()) return;
    nav('/processing', { state: { userStory: text.trim(), country } });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-20">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mb-8 text-center sm:text-left"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">Your story</h1>
            <p className="mt-2 text-sm text-slate-500">Write freely—we structure it on the other side.</p>
          </div>
          <LanguageControl catalog={countries} className="justify-center sm:justify-end" />
        </div>
      </motion.header>

      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4 }}
          className="flex justify-end sm:px-1"
        >
          <div className="max-w-[85%] rounded-2xl rounded-br-md border border-slate-200/90 bg-slate-50/80 px-4 py-3 text-left shadow-soft sm:max-w-[75%]">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Invisio</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Choose your labor-market context, then share projects, care work, side hustles, tools—messy is fine.
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="flex justify-end"
        >
          <div className="w-full max-w-full sm:pl-8">
            <div className="flex justify-end sm:pl-0">
              <div className="w-full max-w-full rounded-2xl rounded-tl-md border border-brand-pink/15 bg-white/90 p-1 shadow-soft-md sm:max-w-[92%]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100/90 px-3 py-2">
                  <label className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    Region
                  </label>
                  <button
                    type="button"
                    onClick={startDictation}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      speechOn
                        ? 'bg-emphasis-red/10 text-emphasis-red ring-1 ring-emphasis-red/20'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                    title={`Speech to text — ${speechLocaleForInput} (or change language in the header).`}
                  >
                    {speechOn ? 'Stop' : '🎙️ Speak your story'}
                  </button>
                </div>
                <div className="p-2">
                  <input
                    type="search"
                    value={countryQuery}
                    onChange={(e) => setCountryQuery(e.target.value)}
                    placeholder="Search 24+ countries…"
                    className="mb-1.5 w-full rounded-lg border border-slate-200/80 bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-brand-purple/20"
                  />
                  <select
                    className="focus-glow mb-2 w-full rounded-xl border-0 bg-slate-50/80 px-3 py-2.5 text-sm text-slate-800 outline-none ring-1 ring-slate-200/80"
                    value={country}
                    disabled={loading}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {filteredCountries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                        {c.region ? ` · ${c.region}` : ''}
                      </option>
                    ))}
                  </select>
                  <div className="relative">
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={8}
                      placeholder="I taught myself to wire up APIs after running events for a youth club…"
                      className="focus-glow w-full resize-y rounded-xl border-0 bg-transparent px-3 py-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400"
                    />
                    <AnimatePresence>
                      {speechOn && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="pointer-events-none absolute bottom-2 right-3 flex items-center gap-2 text-xs font-medium text-emphasis-orange"
                        >
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emphasis-orange/50" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emphasis-orange" />
                          </span>
                          Listening
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100/80 px-3 py-2.5">
                  <p className="text-xs text-slate-400">{text.trim().length} chars</p>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={submit}
                    disabled={!text.trim()}
                    className="rounded-xl bg-grad-cta px-5 py-2 text-sm font-semibold text-white shadow-soft transition disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Run analysis
                  </motion.button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
