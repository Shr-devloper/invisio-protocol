import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { analyzeProfile } from '../utils/api';

const steps = [
  'Reading your story',
  'Turning it into clear skills',
  'Checking how work is changing',
  'Matching roles in this country',
  'Putting your profile together'
];

export function Processing() {
  const loc = useLocation();
  const nav = useNavigate();
  const [msg, setMsg] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => {
    const { userStory, country } = loc.state || {};
    if (!userStory || !country) {
      nav('/input', { replace: true });
      return;
    }
    const runKey = `${userStory}::${country}`;
    if (window.__invisioInFlight === runKey) return;
    window.__invisioInFlight = runKey;

    const id = setInterval(() => {
      setMsg((m) => (m + 1) % steps.length);
    }, 2200);

    analyzeProfile(userStory, country)
      .then((res) => {
        sessionStorage.setItem(
          'invisio:last',
          JSON.stringify({ profileId: res.profileId, result: res.result, userStory, country })
        );
        clearInterval(id);
        delete window.__invisioInFlight;
        nav('/results', { replace: true });
      })
      .catch((e) => {
        clearInterval(id);
        delete window.__invisioInFlight;
        setErr(e.message || 'Analysis failed');
      });

    return () => clearInterval(id);
  }, [loc.state, nav]);

  if (err) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="font-medium text-emphasis-red">Something went wrong</p>
        <p className="mt-2 text-sm text-slate-500">{err}</p>
        <button
          type="button"
          onClick={() => nav('/input')}
          className="mt-6 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 shadow-soft hover:bg-slate-50"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-28 sm:min-h-[60vh]">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <motion.div
          className="absolute h-full w-full rounded-full bg-grad-cta opacity-25 blur-2xl"
          animate={{ scale: [1, 1.08, 1], opacity: [0.2, 0.32, 0.2] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute h-[88%] w-[88%] rounded-full border border-white/50 bg-gradient-to-br from-brand-pink/20 to-brand-purple/30 shadow-soft-md"
          animate={{ rotate: 360 }}
          transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
        />
        <motion.div
          className="absolute h-3/4 w-3/4 rounded-full bg-grad-cta shadow-glow-pink"
          animate={{ scale: [1, 0.96, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="relative z-10 h-2 w-2 rounded-full bg-white/90 shadow-lg" />
      </div>
      <motion.p
        key="title"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-10 text-center text-lg font-medium text-slate-800"
      >
        Analyzing your real-world skills…
      </motion.p>
      <motion.p
        key={msg}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mt-2 text-center text-sm text-slate-500"
      >
        {steps[msg]}
      </motion.p>
    </div>
  );
}
