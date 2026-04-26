import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PremiumCard } from '../components/PremiumCard';
import { SectionHeading } from '../components/SectionHeading';
import { HumanSummaryModal } from '../components/HumanSummaryModal';
import { SkillGraph } from '../components/SkillGraph';
import { SkillNodeGraph } from '../components/SkillNodeGraph';
import { CountryInsightsPanel } from '../components/CountryInsightsPanel';
import { ReadinessGauge } from '../components/ReadinessGauge';
import { getCountries, reframeAnalysis, fetchHumanSummary } from '../utils/api';
import { LanguageControl } from '../components/LanguageControl';
import { getDisplayLanguage } from '../utils/displayLanguage';

function loadPayload() {
  const raw = sessionStorage.getItem('invisio:last');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** @param {number} v */
function compositeRiskTone(v) {
  if (v >= 60) return { text: 'text-emphasis-red', bar: 'from-emphasis-red/90 to-rose-400/70', label: 'Higher exposure' };
  if (v >= 45) return { text: 'text-emphasis-yellow', bar: 'from-emphasis-yellow/90 to-amber-400/80', label: 'Moderate' };
  return { text: 'text-emphasis-green', bar: 'from-emphasis-green/90 to-emerald-500/80', label: 'Lower exposure' };
}

/** @param {number} v */
function perSkillBarClass(v) {
  if (v >= 60) return 'bg-gradient-to-r from-emphasis-red/90 to-rose-400/90';
  if (v >= 40) return 'bg-gradient-to-r from-emphasis-yellow/90 to-amber-400/80';
  return 'bg-gradient-to-r from-emphasis-green/90 to-emerald-500/80';
}

/** @param {string} growth */
function growthTone(growth) {
  if (growth === 'up') return { dot: 'bg-emphasis-green', text: 'text-emphasis-green' };
  if (growth === 'down') return { dot: 'bg-emphasis-red', text: 'text-emphasis-red' };
  return { dot: 'bg-emphasis-yellow', text: 'text-slate-500' };
}

/** @param {number} s Match or fit in 0–1 */
function opportunityBarClass(s) {
  if (s >= 0.7) return 'from-emerald-500 to-emerald-400';
  if (s >= 0.4) return 'from-amber-500 to-amber-400';
  return 'from-rose-500 to-rose-400';
}

export function Results() {
  const [payload, setPayload] = useState(() => loadPayload());
  const [catalog, setCatalog] = useState(/** @type {{ countries?: object[] } | null} */ (null));
  const [reframing, setReframing] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryLocal, setSummaryLocal] = useState('');
  const [summaryVoice, setSummaryVoice] = useState('en-US');
  const [summaryLang, setSummaryLang] = useState(/** @type {string | null} */ (null));
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    getCountries()
      .then((d) => setCatalog(d))
      .catch(() => setCatalog(null));
  }, []);

  useEffect(() => {
    setSummaryText('');
    setSummaryEn('');
    setSummaryLocal('');
    setSummaryVoice('en-US');
    setSummaryLang(null);
    setSummaryError(null);
  }, [payload?.result?.meta?.generatedAt, payload?.country, payload?.profileId]);

  useEffect(() => {
    const onLang = () => {
      setSummaryText('');
      setSummaryEn('');
      setSummaryLocal('');
      setSummaryVoice('en-US');
      setSummaryLang(null);
    };
    window.addEventListener('invisio:languagechange', onLang);
    return () => window.removeEventListener('invisio:languagechange', onLang);
  }, []);

  const data = payload;
  const countryMeta = useMemo(() => {
    const list = catalog?.countries;
    if (!list || !data?.country) return null;
    return list.find((c) => c.id === data.country) ?? null;
  }, [catalog, data]);

  const mergedCountryInsights = useMemo(() => {
    if (!data?.result?.meta?.country) return countryMeta;
    const m = data.result.meta.country;
    return { ...countryMeta, ...m, key_sectors: m.key_sectors || countryMeta?.key_sectors };
  }, [countryMeta, data]);

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="text-slate-500">No analysis in this session.</p>
        <Link
          to="/input"
          className="mt-4 inline-block text-sm font-medium text-brand-purple hover:underline"
        >
          Start a new run
        </Link>
      </div>
    );
  }

  const { result, profileId, userStory, country } = data;
  const mapped = result.extraction.mapped;
  const risk = result.risk;
  const opps = result.opportunities.top;
  const growth = result.opportunities.growthPath;
  const fp = result.futureProof;
  const composite = compositeRiskTone(risk.riskScorePercent);
  const industries = result.industries?.industries ?? [];
  const career = result.careerGuidance;
  const oi = result.opportunityIntelligence;
  const legacyNextSteps = career?.next_steps ?? [];

  const graphItems = mapped.map((m) => ({
    label: m.taxonomy.name,
    value: Math.round(m.taxonomy.confidence)
  }));

  const countryOptions = catalog?.countries ?? [];
  const filteredCountries = countryOptions.filter(
    (c) =>
      !countryQuery.trim() ||
      c.name.toLowerCase().includes(countryQuery.toLowerCase()) ||
      c.id.toLowerCase().includes(countryQuery.toLowerCase())
  );

  const onCountryChange = async (nextId) => {
    if (!nextId || nextId === country || reframing) return;
    setReframing(true);
    try {
      const res = await reframeAnalysis(result.extraction, nextId, userStory, profileId);
      const updated = { ...data, result: res.result, country: nextId };
      sessionStorage.setItem('invisio:last', JSON.stringify(updated));
      setPayload(updated);
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert(e instanceof Error ? e.message : 'Could not switch country');
    } finally {
      setReframing(false);
    }
  };

  const openSimpleSummary = async () => {
    setSummaryOpen(true);
    if (summaryLocal) return;
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const display = getDisplayLanguage();
      const res = await fetchHumanSummary(result, { displayLanguage: display, country });
      setSummaryText(res.summary ?? res.summary_local);
      setSummaryEn(res.summary_en);
      setSummaryLocal(res.summary_local);
      setSummaryVoice(res.voice_locale || 'en-US');
      setSummaryLang(res.language ?? null);
    } catch (e) {
      setSummaryError(e instanceof Error ? e.message : 'Could not build summary');
    } finally {
      setSummaryLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Global labor intelligence</p>
          <h1 className="font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Your results</h1>
          <p className="mt-2 text-sm text-slate-500">
            <span className="text-slate-700">{result.meta.country.name}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-mono text-xs text-slate-400">{profileId}</span>
          </p>
          <div className="mt-3">
            <LanguageControl catalog={countryOptions} />
          </div>
        </div>
        <div className="flex w-full max-w-md flex-col gap-3 lg:w-96">
          <div>
            <label className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Jurisdiction (live)</label>
            <input
              type="search"
              value={countryQuery}
              onChange={(e) => setCountryQuery(e.target.value)}
              placeholder="Filter countries…"
              className="mb-1.5 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-brand-purple/20"
            />
            <select
              value={country}
              disabled={reframing || !filteredCountries.length}
              onChange={(e) => onCountryChange(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/90 bg-canvas-elevated/90 py-2.5 pl-3 pr-8 text-sm font-medium text-slate-800 focus-glow"
            >
              {filteredCountries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
            {reframing && <p className="mt-1 text-xs text-brand-purple">Recalibrating for selected economy…</p>}
            {result.meta.country?.economicSignals && (
              <p className="mt-2 text-[11px] text-slate-500">
                Wage index {result.meta.country.laborEarningsIndex} · ref. GDP (PPP) $
                {result.meta.country.economicSignals?.referenceGdpPppUsd?.toLocaleString?.() ?? '—'}
              </p>
            )}
          </div>
          <CountryInsightsPanel country={mergedCountryInsights} compact />
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/card/${profileId}`}
            className="inline-flex items-center rounded-2xl border border-slate-200/90 bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-800 shadow-soft transition hover:border-brand-purple/30 hover:shadow-soft-md"
          >
            Identity card
          </Link>
          <Link
            to="/input"
            className="inline-flex items-center rounded-2xl border border-transparent px-4 py-2.5 text-sm font-medium text-slate-500 hover:bg-white/60"
          >
            New run
          </Link>
        </div>
      </div>

      {(() => {
        const rd =
          mergedCountryInsights?.realDataInsights ||
          result.meta.country?.realDataInsights ||
          result.meta.country?.economicSignals?.realDataInsights;
        if (!rd || typeof rd !== 'object') return null;
        const gdp = rd.gdpPerCapitaUsd;
        const growth = rd.growthRatePct;
        const fin = rd.financialInclusionPct;
        const internet = rd.internetAccessPct;
        const sectorStr = rd.sectorStrength;
        const agEm = rd.agricultureEmphasis;
        if (
          gdp == null &&
          growth == null &&
          fin == null &&
          internet == null &&
          sectorStr == null &&
          agEm == null
        ) {
          return null;
        }
        return (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <PremiumCard>
              <SectionHeading
                eyebrow="Economic intelligence"
                title="Economic intelligence panel"
                description="Unified signals from the processed dataset (World Bank, Findex, sector profile). These feed risk and opportunity scoring — not shown for decoration only."
                icon="🌍"
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {gdp != null && (
                  <div className="rounded-2xl border border-slate-100/90 bg-canvas-elevated/70 px-4 py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">GDP / capita</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900">
                      USD {Number(gdp).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </p>
                    {rd.gdpSeriesYear != null && (
                      <p className="mt-0.5 text-[10px] text-slate-500">Series year {rd.gdpSeriesYear}</p>
                    )}
                  </div>
                )}
                {growth != null && (
                  <div className="rounded-2xl border border-slate-100/90 bg-canvas-elevated/70 px-4 py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Growth rate</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900">
                      {Number(growth) > 0 ? '+' : ''}
                      {Number(growth).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                    </p>
                    {rd.growthRateSource && (
                      <p className="mt-0.5 text-[10px] text-slate-500">Source: {String(rd.growthRateSource)}</p>
                    )}
                  </div>
                )}
                {internet != null && (
                  <div className="rounded-2xl border border-slate-100/90 bg-canvas-elevated/70 px-4 py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Internet access</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900">
                      {Number(internet).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                    </p>
                    {rd.findexYear != null && (
                      <p className="mt-0.5 text-[10px] text-slate-500">Findex {rd.findexYear}</p>
                    )}
                  </div>
                )}
                {fin != null && (
                  <div className="rounded-2xl border border-slate-100/90 bg-canvas-elevated/70 px-4 py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Financial inclusion</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900">
                      {Number(fin).toLocaleString('en-US', { maximumFractionDigits: 1 })}%
                    </p>
                    {rd.findexYear != null && (
                      <p className="mt-0.5 text-[10px] text-slate-500">Findex {rd.findexYear}</p>
                    )}
                  </div>
                )}
                {(sectorStr != null || agEm != null) && (
                  <div className="rounded-2xl border border-slate-100/90 bg-canvas-elevated/70 px-4 py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Sector profile</p>
                    {sectorStr != null && (
                      <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900">
                        Strength {Number(sectorStr).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                      </p>
                    )}
                    {agEm != null && (
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        Agriculture emphasis {(Number(agEm) * 100).toFixed(0)}% (config proxy)
                      </p>
                    )}
                  </div>
                )}
              </div>
            </PremiumCard>
          </motion.div>
        );
      })()}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-r from-white/90 via-slate-50/90 to-white/80 p-px shadow-soft-md">
          <div className="flex flex-col gap-4 rounded-[1.35rem] bg-gradient-to-br from-brand-pink/[0.07] via-white to-brand-purple/[0.08] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-6">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-pink/90">Simple explanation</p>
              <p className="mt-1 font-display text-base font-bold text-slate-900 sm:text-lg">
                Get the same insights in everyday language
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                One clear read-through — what matters for you, what to do next, without the dashboard jargon. Open it,
                then use <span className="font-medium text-slate-600">Listen to guidance</span> to hear the local
                version in your market&apos;s voice when translation is on.
              </p>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.99 }}
              onClick={openSimpleSummary}
              className="shrink-0 rounded-2xl bg-grad-cta px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_32px_-8px_rgba(139,92,246,0.45)]"
            >
              Explain my opportunities simply
            </motion.button>
          </div>
        </div>
      </motion.div>

      <HumanSummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        summary={summaryText}
        summaryEn={summaryEn}
        summaryLocal={summaryLocal}
        voiceLocale={summaryVoice}
        language={summaryLang || undefined}
        loading={summaryLoading}
        error={summaryError}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <PremiumCard>
          <SectionHeading
            eyebrow="Skills & evidence"
            title="What we heard from you"
            description="Mapped capabilities from your story, with how confident the match is."
            icon="🧩"
          />
          <div className="mt-1 space-y-3">
            {mapped.length === 0 && (
              <p className="text-sm text-slate-500">No strong matches yet. Add concrete examples and re-run.</p>
            )}
            {mapped.map((m, i) => (
              <motion.div
                key={m.taxonomy.id}
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.04, duration: 0.35 }}
                whileHover={{ scale: 1.01 }}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100/90 bg-canvas-elevated/80 p-4 shadow-soft"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 inline-flex max-w-full items-center gap-2 rounded-xl bg-gradient-to-r from-brand-pink to-brand-purple px-3 py-1 text-xs font-semibold text-white shadow-sm">
                    {m.taxonomy.name}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{m.evidence || '—'}</p>
                  {m.taxonomy?.esco && (
                    <p className="mt-1 text-[10px] text-slate-400">{m.taxonomy.esco}</p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-semibold text-emphasis-green tabular-nums">
                    {m.taxonomy.confidence}
                    <span className="text-sm">%</span>
                  </p>
                  <p className="text-[10px] font-medium text-slate-400">confidence</p>
                </div>
              </motion.div>
            ))}
          </div>
        </PremiumCard>

        <PremiumCard delay={0.05}>
          <SectionHeading
            eyebrow="Distribution"
            title="How your confidence lands"
            description="Shape of your skill confidence — useful to spot a star strength vs. a work-in-progress."
            icon="📈"
          />
          <h2 className="sr-only">Skill graph</h2>
          <div className="mt-2 border-b border-slate-100/80 pb-2">
            <SkillNodeGraph items={graphItems} />
          </div>
          <p className="mb-1 mt-4 text-[11px] font-medium text-slate-400">Curve</p>
          <SkillGraph items={graphItems} />
        </PremiumCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <PremiumCard>
          <SectionHeading
            eyebrow="Change & security"
            title="How much routine work may shift"
            description="A practical view of where technology could change how the work you described is done — not a verdict on you."
            icon="📊"
          />
          <h2 className="sr-only">How work may shift</h2>
          <p className="text-xs text-slate-500">Context: {result.meta.country.id}</p>
          <div className="mt-3">
            <div className="mb-3 flex items-end justify-between">
              <p className={`text-3xl font-display font-bold tabular-nums ${composite.text}`}>
                {risk.riskScorePercent}
                <span className="ml-0.5 text-base font-medium text-slate-400">%</span>
              </p>
              <p className="text-right text-xs text-slate-500">{composite.label}</p>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${Math.min(100, risk.riskScorePercent)}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.85, ease: [0.25, 0.1, 0.25, 1] }}
                className={`h-full rounded-full bg-gradient-to-r ${composite.bar}`}
              />
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {risk.perSkill.map((p) => (
                <div
                  key={p.skillId}
                  className="rounded-xl border border-slate-100/90 bg-canvas-elevated/60 p-3"
                >
                  <p className="text-xs font-medium text-slate-700">{p.name}</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90">
                    <div
                      className={`h-full rounded-full ${perSkillBarClass(p.adjustedAutomationScore)}`}
                      style={{ width: `${p.adjustedAutomationScore}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    <span className="font-medium text-slate-600">{p.adjustedAutomationScore}%</span> signal
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-emerald-200/60 bg-emerald-50/80 px-2.5 py-1.5 text-emerald-800">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emphasis-green" />
                Safer: {risk.safeSkills.map((s) => s.name).join(', ') || '—'}
              </span>
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-amber-200/60 bg-amber-50/80 px-2.5 py-1.5 text-amber-900">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emphasis-yellow" />
                Watch: {risk.riskySkills.map((s) => s.name).join(', ') || '—'}
              </span>
            </div>
          </div>
        </PremiumCard>

        <PremiumCard delay={0.05}>
          <SectionHeading
            eyebrow="Forward look"
            title="Ways to stay relevant"
            description="Where to build depth on skills that already show up in your story."
            icon="✨"
          />
          <h2 className="sr-only">Future-proofing</h2>
          <ul className="mt-1 space-y-3 text-sm">
            {fp.dataset.map((d) => (
              <li
                key={d.skillId}
                className="rounded-xl border-l-2 border-brand-purple/50 bg-canvas-elevated/50 py-1 pl-3 text-slate-600"
              >
                <span className="font-semibold text-slate-800">{d.name}</span>
                <span className="text-slate-500"> — {d.rationale}</span>
              </li>
            ))}
            {fp.aiFocus.map((a, i) => (
              <li
                key={i}
                className="rounded-xl border-l-2 border-brand-pink/50 bg-rose-50/30 py-1 pl-3 text-slate-600"
              >
                <span className="font-semibold text-slate-800">{a.title}</span>
                <span className="text-slate-500"> — {a.rationale}</span>
              </li>
            ))}
            {!fp.dataset.length && !fp.aiFocus.length && (
              <li className="text-sm text-slate-500">Add more specific skills in your story to enrich this section.</li>
            )}
          </ul>
        </PremiumCard>
      </div>

      <div className="mt-6">
        <PremiumCard>
          <SectionHeading
            eyebrow="Market fit"
            title="Opportunities that line up with you"
            description="Typical pay context and demand, scored for this country — not a job guarantee."
            icon="🎯"
          />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {opps.map((o, i) => {
              const g = growthTone(o.growthOutlook);
              const sal = o.salary;
              return (
                <motion.div
                  key={o.jobId}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.04 }}
                  whileHover={{ y: -2, transition: { duration: 0.2 } }}
                  className="group flex flex-col rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/90 p-5 shadow-soft transition hover:border-brand-purple/25 hover:shadow-card-hover"
                >
                  <p className="text-sm font-semibold text-slate-900">{o.role}</p>
                  <p className="text-xs text-slate-500">{o.sector}</p>
                  <p className="mt-3 text-lg font-bold text-emphasis-orange">{sal?.display || '—'}</p>
                  {o.workChannels && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      Mix — formal {Math.round((o.workChannels.formal || 0) * 100)}% · gig{' '}
                      {Math.round((o.workChannels.gig || 0) * 100)}% · self{' '}
                      {Math.round((o.workChannels.self_employed || 0) * 100)}% · learn{' '}
                      {Math.round((o.workChannels.training || 0) * 100)}%
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-md bg-slate-100/90 px-2 py-0.5 font-medium text-slate-700">
                      {o.demandLabel}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${g.text}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${g.dot}`} />
                      {o.growthLabel}
                    </span>
                    <span className="font-medium text-emphasis-green">Match {Math.round(o.matchScore)}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </PremiumCard>
      </div>

      {oi ? (
        <div className="mt-6 space-y-6">
          <PremiumCard>
            <SectionHeading
              eyebrow="Industry & fit"
              title="Where you can work"
              description="Sectors, types of organizations, and readiness — from your skills and this country, not from invented company names."
              icon="🏢"
            />

            {oi.readiness_score && (
              <div className="mt-5 rounded-2xl border border-slate-200/80 bg-canvas-elevated/70 p-4 sm:p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Readiness</p>
                <ReadinessGauge
                  score={oi.readiness_score.readiness_score}
                  level={oi.readiness_score.level}
                  explanation={oi.readiness_score.explanation}
                />
              </div>
            )}

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Industry fit</h3>
                <p className="mt-0.5 text-xs text-slate-500">How strongly your profile aligns with each sector in this market.</p>
                <ul className="mt-3 space-y-3">
                  {(oi.industries || []).map((ind) => {
                    const w = Math.min(100, Math.max(0, (ind.match_score ?? 0) * 100));
                    return (
                      <li
                        key={ind.name}
                        className="rounded-xl border border-slate-100/90 bg-canvas-elevated/60 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-800">{ind.name}</span>
                          <span className="shrink-0 text-[10px] font-medium uppercase text-slate-500">
                            {ind.demand_level} demand
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/90">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${opportunityBarClass(ind.match_score ?? 0)}`}
                            style={{ width: `${w}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{ind.reason}</p>
                      </li>
                    );
                  })}
                </ul>
                {!oi.industries?.length && <p className="text-sm text-slate-500">—</p>}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-800">Company and work types</h3>
                <p className="mt-0.5 text-xs text-slate-500">Structural fit — not a list of made-up firms.</p>
                <ul className="mt-3 space-y-3">
                  {(oi.company_types || []).map((c) => {
                    const w = Math.min(100, Math.max(0, (c.fit_score ?? 0) * 100));
                    return (
                      <li
                        key={c.type}
                        className="rounded-xl border border-slate-100/90 bg-canvas-elevated/60 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-800">{c.type}</span>
                          <span className="text-[10px] font-medium text-slate-600">{c.hiring_probability} hiring signal</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${opportunityBarClass(c.fit_score ?? 0)}`}
                            style={{ width: `${w}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{c.reason}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {oi.companies?.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-800">Relevant example patterns (dataset)</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Filtered for your country and sector alignment. Labels are patterns, not live endorsements.
                </p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {oi.companies.map((c) => (
                    <li
                      key={`${c.company_name}-${c.sector}`}
                      className="flex flex-col rounded-xl border border-slate-100/90 bg-white/60 px-3 py-2.5 text-sm"
                    >
                      <span className="font-medium text-slate-800">{c.company_name}</span>
                      <span className="text-[10px] text-slate-500">
                        {c.sector} · {c.hiring_type}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Application plan</h3>
                <p className="mt-0.5 text-xs text-slate-500">Step-by-step, adapted to this country’s labour context.</p>
                <ol className="mt-3 space-y-2 text-sm text-slate-700">
                  {(oi.application_path || []).map((step, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="font-bold text-brand-purple">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Skill gaps & next steps</h3>
                <p className="mt-0.5 text-xs text-slate-500">Grounded in role requirements and your mapped skills.</p>
                {oi.skill_gaps?.length > 0 && (
                  <ul className="mt-2 list-disc pl-4 text-sm text-slate-600">
                    {oi.skill_gaps.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                )}
                {oi.next_steps?.length > 0 && (
                  <ol className="mt-3 space-y-1.5 text-sm text-slate-700">
                    {oi.next_steps.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-bold text-slate-400">{i + 1}.</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </PremiumCard>

          {career?.where_to_apply?.length > 0 && (
            <PremiumCard>
              <h2 className="text-sm font-semibold text-slate-800">Career guidance (summary)</h2>
              <p className="mt-1 text-xs text-slate-500">Channels and themes from the same analysis.</p>
              <ul className="mt-2 list-disc pl-4 text-sm text-slate-600">
                {career.where_to_apply.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </PremiumCard>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <PremiumCard>
            <h2 className="text-sm font-semibold text-slate-800">Industries & hire signal</h2>
            <p className="mt-1 text-xs text-slate-500">Mapped from your skill categories to sector demand in this country.</p>
            <ul className="mt-3 space-y-2">
              {industries.map((i) => (
                <li
                  key={i.industryId}
                  className="flex items-center justify-between rounded-xl border border-slate-100/90 bg-canvas-elevated/60 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-slate-800">{i.name}</span>
                  <span className="text-xs font-semibold text-emphasis-green">Hire {i.hiringProbability}%</span>
                </li>
              ))}
              {!industries.length && <li className="text-sm text-slate-500">—</li>}
            </ul>
          </PremiumCard>
          <PremiumCard delay={0.05}>
            <h2 className="text-sm font-semibold text-slate-800">Career guidance</h2>
            <p className="mt-1 text-xs text-slate-500">Where to apply, what is hiring, realistic pathways.</p>
            {career?.where_to_apply?.length > 0 && (
              <ul className="mt-2 list-disc pl-4 text-sm text-slate-600">
                {career.where_to_apply.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            {legacyNextSteps.length > 0 && (
              <ol className="mt-3 space-y-1.5 text-sm text-slate-700">
                {legacyNextSteps.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-brand-purple">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            )}
          </PremiumCard>
        </div>
      )}

      <div className="mt-6">
        <PremiumCard>
          <SectionHeading
            eyebrow="Roadmap"
            title="A path you can act on"
            description="Phased steps — from near term to a stronger position in the market you picked."
            icon="🗺️"
          />
          <ol className="relative mt-5 space-y-0 pl-1">
            {growth.timeline.map((g, i) => (
              <li key={g.phase} className="relative pb-8 pl-8 last:pb-0">
                {i < growth.timeline.length - 1 && (
                  <div
                    className="absolute left-[11px] top-5 h-full w-px bg-gradient-to-b from-brand-pink/40 via-brand-purple/40 to-transparent"
                    aria-hidden
                  />
                )}
                <span className="absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200/90 bg-white text-xs font-bold text-brand-purple shadow-soft">
                  {i + 1}
                </span>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{g.phase}</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-800">{g.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{g.body}</p>
              </li>
            ))}
          </ol>
        </PremiumCard>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="mt-6 rounded-3xl border border-slate-200/70 bg-gradient-to-br from-white/90 to-slate-50/80 p-6 shadow-soft-md"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Your story</p>
        <p className="mt-2 line-clamp-5 text-sm leading-relaxed text-slate-600">{userStory}</p>
      </motion.div>
    </div>
  );
}
