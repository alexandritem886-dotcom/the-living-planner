import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { CalendarDays, Download, LayoutDashboard, Menu, SunMedium, Trophy, X } from 'lucide-react';
import { NAV_GROUPS } from '../../navigation';
import { usePwa } from '../../context/PwaContext';

const PRIMARY = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/daily', label: 'Today', icon: SunMedium },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/goals', label: 'Goals', icon: Trophy },
];

export function MobileNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { canInstall, install } = usePwa();
  const location = useLocation();

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  return (
    <>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/80 bg-white/90 backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pb-1.5 pt-1.5">
          {PRIMARY.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10.5px] font-semibold transition ${
                  isActive ? 'text-[var(--accent)]' : 'text-plum-400 hover:text-plum-600'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-12 items-center justify-center rounded-2xl transition ${isActive ? 'bg-[var(--accent-soft)]' : ''}`}>
                    <Icon size={19} strokeWidth={isActive ? 2.1 : 1.8} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10.5px] font-semibold transition ${moreOpen ? 'text-[var(--accent)]' : 'text-plum-400 hover:text-plum-600'}`}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
          >
            <span className={`flex h-8 w-12 items-center justify-center rounded-2xl ${moreOpen ? 'bg-[var(--accent-soft)]' : ''}`}>
              <Menu size={19} strokeWidth={1.8} />
            </span>
            More
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[70] flex items-end bg-plum-900/35 backdrop-blur-[3px] animate-fade-in lg:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) setMoreOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="All sections" className="max-h-[84vh] w-full overflow-y-auto rounded-t-[32px] border-t border-white/80 bg-[#fdfafc] px-5 pb-8 pt-4 shadow-lift animate-fade-up">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-plum-200" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Every space</p>
                <h2 className="font-display text-2xl font-semibold text-ink">Where would you like to go?</h2>
              </div>
              <button type="button" onClick={() => setMoreOpen(false)} className="icon-btn" aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-plum-400">{group.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map(({ to, label, icon: Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={to === '/'}
                        onClick={() => setMoreOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-[13px] font-semibold transition ${
                            isActive
                              ? 'border-transparent bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--theme-ink)]'
                              : 'border-plum-100/80 bg-white/70 text-plum-600'
                          }`
                        }
                      >
                        <Icon size={16} className="shrink-0 text-[var(--accent)]" />
                        <span className="leading-tight">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {canInstall && (
              <button
                type="button"
                onClick={() => { setMoreOpen(false); void install(); }}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white shadow-sm"
              >
                <Download size={16} /> Install The Living Planner
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
