import { motion } from 'framer-motion';

/**
 * Glass card with subtle gradient border and hover glow (premium shell).
 * @param {React.PropsWithChildren<{ className?: string; delay?: number; noHoverLift?: boolean }>} props
 */
export function PremiumCard({ children, className = '', delay = 0, noHoverLift = false }) {
  return (
    <div className={`rounded-[1.25rem] bg-gradient-to-br from-brand-pink/25 via-white/50 to-brand-purple/20 p-px shadow-soft-md ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-24px' }}
        transition={{ duration: 0.5, delay, ease: [0.25, 0.1, 0.25, 1] }}
        whileHover={
          noHoverLift
            ? undefined
            : { y: -3, boxShadow: '0 20px 40px -12px rgba(139, 92, 246, 0.15)' }
        }
        className="group relative h-full overflow-hidden rounded-[1.2rem] border border-white/60 bg-white/80 p-6 shadow-soft backdrop-blur-md sm:p-7"
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br from-brand-pink/20 to-brand-purple/10 opacity-40 blur-3xl transition-opacity duration-500 group-hover:opacity-70"
          aria-hidden
        />
        <div className="relative z-[1]">{children}</div>
      </motion.div>
    </div>
  );
}
