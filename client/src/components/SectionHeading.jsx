/**
 * @param {{ eyebrow?: string; title: string; description?: string; icon?: React.ReactNode }} props
 */
export function SectionHeading({ eyebrow, title, description, icon }) {
  return (
    <div className="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-start gap-2.5 sm:items-center">
          {icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-pink/15 to-brand-purple/15 text-lg shadow-sm">
              {icon}
            </span>
          )}
          <h2 className="min-w-0 font-display text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{title}</h2>
        </div>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p>}
      </div>
    </div>
  );
}
