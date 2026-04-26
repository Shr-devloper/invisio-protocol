import { useEffect, useMemo, useState } from 'react';
import { getDisplayLanguage, setDisplayLanguage } from '../utils/displayLanguage';

/**
 * @param {{ className?: string; catalog?: { i18n?: { language: string; voice_locale: string } }[] | null }} props
 */
export function LanguageControl({ className = '', catalog = null }) {
  const [value, setValue] = useState(() => getDisplayLanguage());
  useEffect(() => {
    const sync = () => setValue(getDisplayLanguage());
    window.addEventListener('invisio:languagechange', sync);
    return () => window.removeEventListener('invisio:languagechange', sync);
  }, []);

  const options = useMemo(() => {
    const codes = new Set(['auto', 'en']);
    if (catalog?.length) {
      for (const c of catalog) {
        if (c?.i18n?.language) codes.add(c.i18n.language);
      }
    }
    ['hi', 'pt', 'es', 'de', 'fr'].forEach((c) => codes.add(c));
    return Array.from(codes);
  }, [catalog]);

  const labelFor = (code) => {
    if (code === 'auto') return 'Auto (country)';
    try {
      const dn = new Intl.DisplayNames([typeof navigator !== 'undefined' ? navigator.language : 'en'], {
        type: 'language'
      });
      if (code === 'en') return `English — ${code}`;
      return `${dn.of(code) || code} — ${code}`;
    } catch {
      return code;
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
        title="Readings & listen follow this when Auto is on"
      >
        <span aria-hidden>🌍</span>
        {value === 'auto' ? 'Auto' : value.toUpperCase()}
      </span>
      <label className="sr-only" htmlFor="invisio-language-override">
        Output language
      </label>
      <select
        id="invisio-language-override"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          setDisplayLanguage(v);
          setValue(v);
          window.dispatchEvent(new Event('invisio:languagechange'));
        }}
        className="max-w-[200px] rounded-full border border-slate-200/90 bg-canvas-elevated/90 py-1 pl-2.5 pr-7 text-xs font-medium text-slate-700 focus-glow"
      >
        {options
          .sort((a, b) => {
            if (a === 'auto') return -1;
            if (b === 'auto') return 1;
            return a.localeCompare(b);
          })
          .map((code) => (
            <option key={code} value={code}>
              {labelFor(code)}
            </option>
          ))}
      </select>
    </div>
  );
}
