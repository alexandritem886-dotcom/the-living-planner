import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, CalendarDays, Download, Flower2, Plus, Search, Sparkles } from 'lucide-react';
import { ALL_NAV_ITEMS } from '../../navigation';
import { usePlanner } from '../../context/PlannerContext';
import { useUI } from '../../context/UIContext';
import { usePwa } from '../../context/PwaContext';
import { useToast } from '../../context/ToastContext';
import { useZonedNow } from '../../lib/hooks';
import { resolveTheme } from '../../data/themes';
import { buildReminderItems } from '../../lib/reminders';
import { formatMediumDate } from '../../lib/dates';
import { GlobalSearch } from './GlobalSearch';

export function Topbar() {
  const { state } = usePlanner();
  const { openQuickAdd, openSurprise } = useUI();
  const { canInstall, install } = usePwa();
  const { toast } = useToast();
  const { dateKey, minutes } = useZonedNow();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);

  const handleInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') toast('Installing The Living Planner…', 'success');
    else if (outcome === 'dismissed') toast('No problem — you can install any time from Settings → App & Offline.', 'info');
  };

  const theme = resolveTheme(state.settings, dateKey);
  const currentItem = [...ALL_NAV_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.to === '/' ? location.pathname === '/' : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)));

  const dueCount = useMemo(
    () => buildReminderItems(state, dateKey).filter((item) => {
      if (item.done) return false;
      if (item.date < dateKey) return true;
      if (item.date > dateKey) return false;
      if (!item.timed) return true;
      const [h, m] = (item.time || '09:00').split(':').map(Number);
      return h * 60 + m <= minutes;
    }).length,
    [state, dateKey, minutes],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const initial = (state.settings.name || 'You').trim().charAt(0).toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/60 bg-white/55 backdrop-blur-xl">
        <div className="flex h-[62px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 lg:hidden" aria-label="Go to dashboard">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f7c7dd] via-[#e1c4f2] to-[#c6b6f0] text-white">
              <Flower2 size={17} strokeWidth={1.8} />
            </span>
            <span className="truncate font-display text-lg font-semibold text-ink">{currentItem?.label ?? 'The Living Planner'}</span>
          </Link>

          <div className="hidden min-w-0 lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-plum-400">The Living Planner</p>
            <h1 className="truncate font-display text-[22px] font-semibold leading-tight text-ink">{currentItem?.label ?? 'Dashboard'}</h1>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-auto hidden h-10 w-56 items-center gap-2 rounded-full border border-plum-100 bg-white/75 px-4 text-left text-sm text-plum-400 shadow-sm transition hover:border-plum-200 hover:bg-white xl:flex 2xl:w-72"
          >
            <Search size={15} />
            <span className="flex-1 truncate">Search everything…</span>
            <kbd className="rounded-md border border-plum-200 bg-plum-50 px-1.5 py-0.5 text-[10px] font-semibold text-plum-400">⌘K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5 xl:ml-2">
            <button type="button" onClick={() => setSearchOpen(true)} className="icon-btn xl:hidden" aria-label="Search">
              <Search size={18} />
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={() => { void handleInstall(); }}
                className="icon-btn text-[var(--accent)]"
                aria-label="Install The Living Planner app"
                title="Install app"
              >
                <Download size={18} />
              </button>
            )}

            <span className="hidden h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3 text-xs font-semibold text-plum-600 2xl:inline-flex">
              <CalendarDays size={14} className="text-[var(--accent)]" />
              {formatMediumDate(dateKey)}
            </span>

            <Link
              to="/settings?tab=themes"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3 text-xs font-semibold text-plum-600 transition hover:bg-white lg:inline-flex"
              title="Open theme gallery"
            >
              <Sparkles size={13} className="text-[var(--accent)]" />
              {theme.name}
            </Link>

            <button type="button" onClick={openSurprise} className="icon-btn relative" aria-label="Open Surprise Drawer" title="Surprise me">
              <Sparkles size={18} />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            </button>

            <Link to="/reminders" className="icon-btn relative" aria-label={`Reminders${dueCount ? `, ${dueCount} needing attention` : ''}`} title="Reminders">
              <Bell size={18} />
              {dueCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm">
                  {dueCount > 99 ? '99+' : dueCount}
                </span>
              )}
            </Link>

            <button type="button" onClick={() => openQuickAdd('task', { date: dateKey })} className="btn btn-primary ml-1 px-3 sm:px-4">
              <Plus size={16} />
              <span className="hidden sm:inline">Quick add</span>
            </button>

            <span className="ml-1 hidden h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-sm font-bold text-[var(--theme-ink)] ring-2 ring-white sm:flex" title={state.settings.name || 'Your profile'}>
              {initial}
            </span>
          </div>
        </div>
      </header>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
