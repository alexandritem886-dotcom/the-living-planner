import { Link } from 'react-router-dom';
import { Compass, Home, SunMedium } from 'lucide-react';
import { BotanicalDecoration, Button, StarField } from '../components/ui';

export default function NotFound() {
  return (
    <div className="hero-panel relative mx-auto max-w-2xl overflow-hidden rounded-[34px] border border-white/80 p-8 text-center shadow-lift sm:p-12">
      <BotanicalDecoration className="absolute -right-8 -top-6 h-56 w-56 text-[var(--accent)] opacity-70" />
      <StarField />
      <div className="relative">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)]">
          <Compass size={26} />
        </span>
        <p className="eyebrow mt-5">Page 404</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[var(--theme-ink)] sm:text-5xl">Lost in the margins</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-plum-600">
          This page isn’t in your planner — it may have been moved, renamed, or never written at all. Let’s get you back to somewhere useful.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Link to="/"><Button><Home size={15} /> Back to dashboard</Button></Link>
          <Link to="/daily"><Button variant="soft" className="border-white/70 bg-white/75"><SunMedium size={15} /> Open today’s plan</Button></Link>
        </div>
      </div>
    </div>
  );
}
