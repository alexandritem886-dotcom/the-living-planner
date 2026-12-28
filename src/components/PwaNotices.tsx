import { CheckCircle2, RefreshCw, WifiOff, X } from 'lucide-react';
import { usePwa } from '../context/PwaContext';
import { Button } from './ui';

export function PwaNotices() {
  const {
    isOnline, needRefresh, offlineReady, applyingUpdate,
    applyUpdate, dismissNeedRefresh, dismissOfflineReady,
  } = usePwa();

  if (isOnline && !needRefresh && !offlineReady) return null;

  return (
    <div className="mx-4 mt-4 space-y-2.5 sm:mx-6 lg:mx-8">
      {!isOnline && (
        <div role="status" className="flex items-start gap-2.5 rounded-2xl border border-plum-200/80 bg-white/85 px-4 py-3 text-sm text-plum-700 shadow-sm backdrop-blur">
          <WifiOff size={17} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <p className="leading-snug">
            <span className="font-semibold text-ink">You’re offline.</span> Everything you change stays on this device and saves as usual.
          </p>
        </div>
      )}

      {needRefresh && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl border border-[var(--accent-2)]/40 bg-gradient-to-r from-[var(--accent-soft)] to-[var(--accent-2-soft)] px-4 py-3 text-sm text-[var(--theme-ink)] shadow-sm sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <RefreshCw size={17} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <p className="leading-snug">
              <span className="font-semibold">A new version of The Living Planner is ready.</span> Refresh to load it — your planner data stays right here.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button size="sm" onClick={() => { void applyUpdate(); }} disabled={applyingUpdate}>
              <RefreshCw size={14} className={applyingUpdate ? 'animate-spin' : ''} />
              {applyingUpdate ? 'Refreshing…' : 'Refresh now'}
            </Button>
            <Button size="sm" variant="ghost" onClick={dismissNeedRefresh}>Later</Button>
          </div>
        </div>
      )}

      {offlineReady && (
        <div role="status" className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-sm">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
          <p className="flex-1 leading-snug">
            <span className="font-semibold">Saved for offline use.</span> The Living Planner is now cached on this device and will open without a connection.
          </p>
          <button type="button" onClick={dismissOfflineReady} className="-mr-1 -mt-0.5 rounded-lg p-1 transition hover:bg-emerald-100" aria-label="Dismiss offline notice">
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
