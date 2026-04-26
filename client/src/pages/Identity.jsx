import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getProfile } from '../utils/api';

function riskClass(v) {
  if (v == null) return 'text-slate-600';
  if (v >= 60) return 'text-emphasis-red';
  if (v >= 45) return 'text-emphasis-yellow';
  return 'text-emphasis-green';
}

export function Identity() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!id) return;
    getProfile(id)
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [id]);

  if (err) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-sm text-slate-500">{err}</p>
        <div className="mt-4">
          <Link to="/" className="text-sm font-medium text-brand-purple hover:underline">
            Home
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  const r = data.result;
  const country = r?.meta?.country;
  const top = r?.opportunities?.top?.[0];
  const risk = r?.risk?.riskScorePercent;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-20">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
        className="overflow-hidden rounded-3xl border border-slate-200/80 bg-canvas-elevated shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_20px_50px_-20px_rgba(15,23,42,0.12)]"
      >
        <div className="relative border-b border-slate-100/90 bg-grad-cta px-8 py-8 text-center">
          <div
            className="pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTTAgMGg2MHY2MEgweiIgZmlsbD0ibm9uZSIvPjxwYXRoIGQ9Ik0wIDYwaDYwTDAgMHoiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjA4KSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNnKSIvPjwvc3ZnPg==')]"
            aria-hidden
          />
          <p className="relative text-[10px] font-semibold uppercase tracking-[0.3em] text-white/80">
            INVISIO Protocol
          </p>
          <p className="relative mt-1 font-display text-lg font-medium text-white">Economic signal certificate</p>
          <p className="relative mt-2 font-mono text-[11px] text-white/60">ID · {data.id}</p>
        </div>
        <div className="space-y-5 px-8 py-7 text-sm">
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <span className="text-xs font-medium text-slate-400">Jurisdiction</span>
            <span className="text-right font-medium text-slate-800">
              {country?.name} <span className="text-slate-400">({country?.id})</span>
            </span>
          </div>
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <span className="text-xs font-medium text-slate-400">Automation exposure</span>
            <span className={`text-2xl font-bold tabular-nums ${riskClass(risk)}`}>
              {risk ?? '—'}
              {risk != null && <span className="ml-0.5 text-sm font-medium text-slate-400">%</span>}
            </span>
          </div>
          <div>
            <span className="text-xs font-medium text-slate-400">Primary opportunity</span>
            <p className="mt-1.5 font-semibold text-slate-900">{top?.role ?? '—'}</p>
            <p className="mt-0.5 text-sm font-medium text-emphasis-orange">{top?.salary?.display}</p>
          </div>
          <p className="pt-1 text-center text-[10px] leading-relaxed text-slate-400">
            Generated from a user narrative. Directional market signal, not a credential.
          </p>
        </div>
        <div className="border-t border-slate-100/90 bg-canvas/80 px-6 py-3 text-center">
          <p className="text-[10px] font-medium tracking-wider text-slate-400">invisio.protocol</p>
        </div>
      </motion.div>
    </div>
  );
}
