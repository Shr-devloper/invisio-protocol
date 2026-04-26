import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const fade = {
  hidden: { opacity: 0, y: 18 },
  show: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.07 * i, duration: 0.55, ease: [0.25, 0.1, 0.25, 1] }
  })
};

const features = [
  { t: 'Skills signal', d: 'Grounded extraction against a configurable taxonomy—not a canned template.' },
  { t: 'Risk & readiness', d: 'Automation exposure tuned by country and sector context from live JSON data.' },
  { t: 'Opportunity fit', d: 'Roles, wages, and demand scored to your mapped capabilities.' }
];

export function Landing() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-20 sm:py-24 lg:py-32">
      <div className="max-w-3xl">
        <motion.p
          custom={0}
          variants={fade}
          initial="hidden"
          animate="show"
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-pink/20 bg-gradient-to-r from-white/80 to-violet-50/60 px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-soft backdrop-blur-sm"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-brand-pink to-brand-purple" aria-hidden />
          Career intelligence
        </motion.p>
        <motion.h1
          custom={1}
          variants={fade}
          initial="hidden"
          animate="show"
          className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.15rem] lg:leading-[1.08]"
        >
          Turn invisible skills into{' '}
          <span className="text-gradient">visible opportunity</span>
        </motion.h1>
        <motion.p
          custom={2}
          variants={fade}
          initial="hidden"
          animate="show"
          className="mt-6 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg"
        >
          INVISIO maps what you have lived and learned into structured skills, future readiness, and market-aligned
          paths—without turning your story into a form.
        </motion.p>
        <motion.div
          custom={3}
          variants={fade}
          initial="hidden"
          animate="show"
          className="mt-10 flex flex-wrap items-center gap-4"
        >
          <Link to="/input" className="inline-block">
            <motion.span
              whileHover={{ y: -2, boxShadow: '0 12px 40px -8px rgba(139, 92, 246, 0.45)' }}
              whileTap={{ scale: 0.99 }}
              className="inline-flex items-center justify-center rounded-2xl bg-grad-cta px-7 py-3.5 text-sm font-semibold text-white shadow-glow-pink transition"
            >
              Start analysis
            </motion.span>
          </Link>
          <span className="text-sm text-slate-400">Your words, your profile—dynamically composed.</span>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.65, ease: [0.25, 0.1, 0.25, 1] }}
        className="mt-20 grid gap-4 sm:grid-cols-3"
      >
        {features.map((c, i) => (
          <motion.div
            key={c.t}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ delay: i * 0.08, duration: 0.45 }}
            whileHover={{ y: -3, transition: { duration: 0.2 } }}
            className="group rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-soft transition duration-300 hover:border-brand-purple/25 hover:shadow-card-hover"
          >
            <p className="text-sm font-semibold text-slate-800">{c.t}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{c.d}</p>
            <div className="mt-4 h-px w-10 bg-grad-line opacity-70" />
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
