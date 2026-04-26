import { motion } from 'framer-motion';

/**
 * Minimal node visualization with soft glow (premium, not default chart)
 * @param {{ items: { label: string; value: number }[] }} props
 */
export function SkillNodeGraph({ items }) {
  if (!items?.length) {
    return (
      <p className="text-sm text-slate-500">
        Map at least one skill to see the graph. Add concrete tools and outcomes, then re-run.
      </p>
    );
  }

  return (
    <div className="relative w-full overflow-x-auto pb-2">
      <div className="flex min-w-max items-end justify-center gap-3 px-1 pt-4 sm:gap-5">
        {items.map((item, i) => {
          const size = 44 + (item.value / 100) * 36;
          return (
            <div key={item.label} className="relative flex flex-col items-center">
              {i > 0 && (
                <div
                  className="absolute -left-3 top-1/2 hidden h-px w-3 -translate-y-1/2 bg-grad-line opacity-50 sm:-left-5 sm:block sm:w-5"
                  aria-hidden
                />
              )}
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center justify-center rounded-full bg-grad-cta shadow-[0_0_0_1px_rgba(255,255,255,0.6),0_4px_20px_-2px_rgba(236,72,153,0.35),0_8px_32px_-4px_rgba(139,92,246,0.25)]"
                style={{ width: size, height: size }}
              >
                <span className="text-xs font-semibold text-white drop-shadow-sm">
                  {item.value}
                  <span className="text-[10px] font-normal opacity-90">%</span>
                </span>
                <div
                  className="absolute inset-0 -z-10 rounded-full bg-grad-cta opacity-50 blur-xl"
                  aria-hidden
                />
              </motion.div>
              <p className="mt-2 max-w-[5.5rem] text-center text-[10px] font-medium leading-tight text-slate-600 sm:max-w-[7rem] sm:text-xs">
                {item.label}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[11px] text-slate-400">Node size reflects confidence</p>
    </div>
  );
}
