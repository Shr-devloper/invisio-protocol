import { motion } from 'framer-motion';

/**
 * @param {React.PropsWithChildren<{ className?: string; delay?: number }>} props
 */
export function GlassCard({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-32px' }}
      transition={{ duration: 0.45, delay, ease: [0.25, 0.1, 0.25, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/75 p-6 shadow-soft transition-shadow duration-300 hover:border-brand-purple/20 hover:shadow-card-hover ${className}`}
    >
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-40 w-40 rounded-full bg-gradient-to-br from-brand-pink/5 to-brand-purple/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        aria-hidden
      />
      <div className="relative">{children}</div>
    </motion.div>
  );
}
