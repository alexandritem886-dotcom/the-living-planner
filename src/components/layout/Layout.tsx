import { useEffect, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import { usePlanner } from '../../context/PlannerContext';
import { useUI } from '../../context/UIContext';
import { useToast } from '../../context/ToastContext';
import { useZonedNow } from '../../lib/hooks';
import { resolveTheme, themeToCssVars } from '../../data/themes';
import { buildReminderItems, isReminderDueNow } from '../../lib/reminders';
import { QuickAddModal } from '../QuickAddModal';
import { SurpriseExperience } from '../SurpriseExperience';
import { PwaNotices } from '../PwaNotices';
import { Drawer } from '../ui';

const NOTIFIED_KEY = 'the-living-planner-notified-v1';

function ReminderNotifier() {
  const { state } = usePlanner();
  const { toast } = useToast();
  const { dateKey } = useZonedNow();

  useEffect(() => {
    const check = () => {
      const items = buildReminderItems(state, dateKey).filter((item) => isReminderDueNow(item, state.settings.timezone));
      if (items.length === 0) return;
      let notified: string[] = [];
      try {
        notified = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]') as string[];
      } catch {
        notified = [];
      }
      const set = new Set(notified);
      let changed = false;
      for (const item of items) {
        const key = `${item.id}|${item.date}|${item.time}`;
        if (set.has(key)) continue;
        set.add(key);
        changed = true;
        toast(`Reminder: ${item.title}`, 'info');
        if (state.settings.browserNotifications && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('The Living Planner', {
              body: `${item.title} · ${item.detail}`,
              tag: key,
              icon: '/icons/icon-192.png',
            });
          } catch {
            // Some browsers restrict page-level notifications; the in-app toast still appears.
          }
        }
      }
      if (changed) {
        try {
          localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(set).slice(-240)));
        } catch {
          // ignore storage limits for notification bookkeeping
        }
      }
    };

    const initial = window.setTimeout(check, 1800);
    const timer = window.setInterval(check, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [state, dateKey, toast]);

  return null;
}

export function Layout() {
  const { state, storageError } = usePlanner();
  const { surpriseOpen, closeSurprise } = useUI();
  const { dateKey } = useZonedNow();
  const location = useLocation();
  const theme = useMemo(() => resolveTheme(state.settings, dateKey), [state.settings, dateKey]);

  useEffect(() => {
    const root = document.documentElement;
    const vars = themeToCssVars(theme);
    Object.entries(vars).forEach(([key, value]) => root.style.setProperty(key, value));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.palette.accent);
  }, [theme]);

  return (
    <div className="app-bg min-h-screen">
      <Sidebar />
      <div className="flex min-h-screen flex-col lg:pl-[268px]">
        <Topbar />
        <PwaNotices />
        {storageError && (
          <div className="mx-4 mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-3 text-sm text-amber-800 sm:mx-6 lg:mx-8">
            <TriangleAlert size={17} className="mt-0.5 shrink-0" />
            <p className="leading-snug">{storageError}</p>
          </div>
        )}
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>
        <footer className="mx-auto hidden w-full max-w-[1500px] px-8 pb-6 text-center text-[11px] text-plum-400 lg:block">
          The Living Planner · local-first, always yours · dates and themes move with you into every new year
        </footer>
      </div>

      <MobileNav />
      <QuickAddModal />
      <Drawer open={surpriseOpen} onClose={closeSurprise} title="Surprise Drawer" subtitle="A little nudge for your curiosity.">
        <SurpriseExperience onClose={closeSurprise} showCustomizeLink />
      </Drawer>
      <ReminderNotifier />
    </div>
  );
}
