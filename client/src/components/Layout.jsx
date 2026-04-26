import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';

const links = [
  { to: '/', label: 'Home' },
  { to: '/input', label: 'Analyze' }
];

export function Layout({ children }) {
  const loc = useLocation();
  return (
    <div className="relative flex min-h-screen flex-col">
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse 120% 80% at 100% -10%, rgba(236, 72, 153, 0.08), transparent), radial-gradient(ellipse 100% 60% at -10% 50%, rgba(139, 92, 246, 0.07), transparent)'
        }}
      />
      <header className="sticky top-0 z-40 border-b border-white/60 bg-[#faf9f7]/85 shadow-[0_1px_0_0_rgba(236,72,153,0.06)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <Link to="/" className="group flex items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-grad-cta shadow-glow-pink ring-2 ring-white/80"
              aria-hidden
            />
            <span className="font-display text-[15px] font-semibold tracking-tight text-slate-800 sm:text-base">
              INVISIO
              <span className="font-normal text-slate-400"> / Protocol</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            {links.map((l) => {
              const active = loc.pathname === l.to;
              return (
                <Link key={l.to} to={l.to}>
                  <motion.span
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`block rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-grad-cta text-white shadow-[0_8px_24px_-4px_rgba(139,92,246,0.35)]'
                        : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'
                    }`}
                  >
                    {l.label}
                  </motion.span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="relative flex-1 pb-24">{children}</main>
    </div>
  );
}
