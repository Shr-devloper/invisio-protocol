import { motion } from 'framer-motion';

/**
 * @param {{ country: Record<string, unknown> | null; compact?: boolean }} props
 */
export function CountryInsightsPanel({ country, compact }) {
  if (!country) return null;
  const inf = typeof country.informal_employment_rate === 'number' ? country.informal_employment_rate * 100 : null;
  const gdp = country.gdp_per_capita;
  const neet = typeof country.youth_neet_rate === 'number' ? country.youth_neet_rate * 100 : null;
  const sectors = Array.isArray(country.key_sectors) ? country.key_sectors : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border border-slate-200/80 bg-white/80 ${compact ? 'p-3' : 'p-4'} shadow-soft`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Country signals</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-800">{String(country.name)}</p>
      <p className="text-[11px] text-slate-500">
        {country.region} · {country.income_group}
      </p>
      <div className={`mt-3 grid ${compact ? 'grid-cols-2 gap-2' : 'grid-cols-2 gap-3 sm:grid-cols-3'}`}>
        {inf != null && (
          <div className="rounded-xl bg-amber-50/80 px-2 py-1.5">
            <p className="text-[10px] text-amber-800/80">Informal employment</p>
            <p className="text-sm font-bold text-amber-900">{inf.toFixed(0)}%</p>
          </div>
        )}
        {gdp != null && (
          <div className="rounded-xl bg-slate-50 px-2 py-1.5">
            <p className="text-[10px] text-slate-500">GDP / capita (USD, est.)</p>
            <p className="text-sm font-bold text-slate-800">
              {Number(gdp).toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </p>
          </div>
        )}
        {neet != null && (
          <div className="rounded-xl bg-rose-50/80 px-2 py-1.5">
            <p className="text-[10px] text-rose-800/80">Youth NEET (est.)</p>
            <p className="text-sm font-bold text-rose-900">{neet.toFixed(0)}%</p>
          </div>
        )}
      </div>
      {sectors.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {sectors.map((s) => (
            <span
              key={String(s)}
              className="rounded-md border border-slate-200/90 bg-white/60 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
            >
              {String(s).replace(/_/g, ' ')}
            </span>
          ))}
        </div>
      )}

      {(() => {
        const rd =
          country.realDataInsights ||
          (country.economicSignals && country.economicSignals.realDataInsights) ||
          null;
        if (!rd || typeof rd !== 'object') return null;
        const gdp = rd.gdpPerCapitaUsd;
        const growth = rd.growthRatePct;
        const fin = rd.financialInclusionPct;
        const internet = rd.internetAccessPct;
        const sectorStr = rd.sectorStrength;
        const agEm = rd.agricultureEmphasis;
        const hasAny =
          gdp != null || growth != null || fin != null || internet != null || sectorStr != null || agEm != null;
        if (!hasAny) return null;
        const src = rd.dataSources && typeof rd.dataSources === 'object' ? rd.dataSources : {};
        const srcLine = [src.gdp_mpo, src.consumption, src.findex].filter(Boolean).slice(0, 3).join(' · ');
        return (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700/90">Economic intelligence</p>
            <p className="mt-2 text-[10px] text-slate-500">Unified processed layer (WB, Findex, sector proxy)</p>
            <div className={`mt-2 grid ${compact ? 'grid-cols-1 gap-2' : 'grid-cols-1 gap-2 sm:grid-cols-2'}`}>
              {gdp != null && (
                <div className="rounded-xl bg-emerald-50/90 px-2 py-1.5">
                  <p className="text-[10px] text-emerald-900/80">GDP / capita (USD)</p>
                  <p className="text-sm font-bold text-emerald-950">
                    {Number(gdp).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </p>
                  {rd.gdpSeriesYear != null && (
                    <p className="text-[9px] text-emerald-800/70">Series {rd.gdpSeriesYear}</p>
                  )}
                </div>
              )}
              {growth != null && (
                <div className="rounded-xl bg-sky-50/90 px-2 py-1.5">
                  <p className="text-[10px] text-sky-900/80">Real growth (YoY %)</p>
                  <p className="text-sm font-bold text-sky-950">
                    {Number(growth) > 0 ? '+' : ''}
                    {Number(growth).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                  </p>
                  {rd.growthRateSource && (
                    <p className="text-[9px] text-sky-800/70">via {String(rd.growthRateSource)}</p>
                  )}
                </div>
              )}
              {fin != null && (
                <div className="rounded-xl bg-violet-50/90 px-2 py-1.5">
                  <p className="text-[10px] text-violet-900/80">Financial access (% adults)</p>
                  <p className="text-sm font-bold text-violet-950">
                    {Number(fin).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                  </p>
                  {rd.findexYear != null && (
                    <p className="text-[9px] text-violet-800/70">Findex {rd.findexYear}</p>
                  )}
                </div>
              )}
              {internet != null && (
                <div className="rounded-xl bg-cyan-50/90 px-2 py-1.5">
                  <p className="text-[10px] text-cyan-900/80">Internet (% adults)</p>
                  <p className="text-sm font-bold text-cyan-950">
                    {Number(internet).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                  </p>
                </div>
              )}
              {(sectorStr != null || agEm != null) && (
                <div className="rounded-xl bg-amber-50/80 px-2 py-1.5">
                  <p className="text-[10px] text-amber-900/80">Sector strength / ag emphasis</p>
                  <p className="text-sm font-bold text-amber-950">
                    {sectorStr != null ? Number(sectorStr).toFixed(2) : '—'}
                    {agEm != null ? ` · ag ${(Number(agEm) * 100).toFixed(0)}%` : ''}
                  </p>
                </div>
              )}
            </div>
            {srcLine ? (
              <p className="mt-2 text-[9px] leading-relaxed text-slate-400">Sources: {srcLine}</p>
            ) : null}
          </div>
        );
      })()}
    </motion.div>
  );
}
