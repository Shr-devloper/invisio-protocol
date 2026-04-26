/**
 * @param {{ score: number; level: string; explanation?: string }} props
 */
export function ReadinessGauge({ score, level, explanation }) {
  const clamped = Math.min(100, Math.max(0, score));
  const color =
    clamped >= 75 ? 'from-emerald-500 to-emerald-400' : clamped >= 45 ? 'from-amber-500 to-amber-400' : 'from-rose-500 to-rose-400';
  const labelColor =
    clamped >= 75 ? 'text-emerald-800' : clamped >= 45 ? 'text-amber-900' : 'text-rose-800';

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-6">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(226 232 240)" strokeWidth="10" />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            className="text-brand-purple"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(clamped / 100) * 326.72} 326.72`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900">{clamped}</span>
          <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">readiness</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className={`text-sm font-semibold ${labelColor}`}>{level}</p>
        {explanation && <p className="mt-1 text-xs leading-relaxed text-slate-600">{explanation}</p>}
        <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${color}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>
    </div>
  );
}
