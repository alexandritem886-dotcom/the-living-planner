import { NavLink, useNavigate } from 'react-router-dom';
import { Cloud, CloudOff, Download, Flower2, HardDrive, Heart, Sparkles } from 'lucide-react';
import { NAV_GROUPS } from '../../navigation';
import { usePlanner } from '../../context/PlannerContext';
import { useSync } from '../../context/SyncContext';
import { usePwa } from '../../context/PwaContext';
import { useZonedNow } from '../../lib/hooks';
import { resolveTheme } from '../../data/themes';

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = usePlanner();
  const sync = useSync();
  const { canInstall, install } = usePwa();
  const { dateKey } = useZonedNow();
  const theme = resolveTheme(state.settings, dateKey);
  const navigate = useNavigate();

  const syncLabel = !sync.configured
    ? 'Local-first · saved on this device'
    : sync.session
      ? sync.status === 'synced'
        ? 'Cloud sync is up to date'
        : sync.status === 'syncing'
          ? 'Syncing with cloud…'
          : sync.status === 'conflict'
            ? 'Sync needs your review'
            : sync.status === 'offline'
              ? 'Offline · changes saved locally'
              : 'Cloud sync is on'
      : 'Cloud configured · not signed in';

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f7c7dd] via-[#e1c4f2] to-[#c6b6f0] text-white shadow-[0_10px_22px_-10px_var(--accent)]">
          <Flower2 size={24} strokeWidth={1.7} />
        </div>
        <div className="min-w-0">
          <p className="font-display text-[23px] font-semibold leading-none tracking-tight text-ink">The Living Planner</p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-plum-400">A life in bloom</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-plum-400/90">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-2xl px-3 py-2 text-[13.5px] font-medium transition ${
                        isActive ? 'nav-active font-semibold' : 'text-plum-600 hover:bg-white/65 hover:text-plum-800'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={`flex h-7 w-7 items-center justify-center rounded-xl transition ${isActive ? 'bg-white/75 text-[var(--accent)] shadow-sm' : 'text-plum-400 group-hover:text-plum-600'}`}>
                          <Icon size={15} strokeWidth={1.9} />
                        </span>
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-4 pb-5 pt-1">
        <div className="rounded-3xl border border-white/80 bg-white/65 p-4 shadow-soft backdrop-blur">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles size={15} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-plum-700">{theme.name}</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-plum-400">
                {state.settings.themeMode === 'auto' ? 'Today’s automatic theme' : 'Manually chosen theme'}
              </p>
            </div>
          </div>
          {canInstall && (
            <button
              type="button"
              onClick={() => { void install(); }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-[11.5px] font-bold text-[var(--accent)] transition hover:bg-white"
            >
              <Download size={13} /> Install app
            </button>
          )}
          <div className="my-3 h-px bg-plum-100" />
          <button type="button" onClick={() => { navigate('/settings?tab=cloud'); onNavigate?.(); }} className="flex w-full items-start gap-2 text-left">
            {!sync.configured ? (
              <HardDrive size={14} className="mt-0.5 shrink-0 text-plum-400" />
            ) : sync.session ? (
              <Cloud size={14} className="mt-0.5 shrink-0 text-emerald-500" />
            ) : (
              <CloudOff size={14} className="mt-0.5 shrink-0 text-plum-400" />
            )}
            <span className="text-[11px] font-medium leading-snug text-plum-500">{syncLabel}</span>
          </button>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[10.5px] text-plum-400">
          Made for every year ahead <Heart size={10} className="text-rose-300" />
        </p>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-white/70 bg-white/55 backdrop-blur-xl lg:block">
      <SidebarContent />
    </aside>
  );
}
