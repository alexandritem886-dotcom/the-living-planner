import { useEffect, useState } from 'react';
import { BellRing, Check, Clock3, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { buildReminderItems, isReminderDueNow, type ReminderItem } from '../lib/reminders';
import { showSystemNotification } from '../lib/notify';
import {
  NOTIFIED_KEY, SNOOZE_MINUTES, readNotified, readSnoozes, reminderKey, snoozeUntil,
  splitSnoozes, startReminderChime, stopVibration, vibrateReminder, writeNotified, writeSnoozes,
} from '../lib/reminderRing';
import { formatTime12, nowIso } from '../lib/dates';
import { Button } from './ui';

export { NOTIFIED_KEY };

function canComplete(item: ReminderItem): boolean {
  return item.kind === 'manual' || item.kind === 'task' || item.kind === 'milestone';
}

/**
 * Watches for reminders that are due while the planner is open. It nudges gently: an in-app toast,
 * an optional system notification, and for opted-in reminders a short chime with a card you can
 * snooze, dismiss or complete. It never locks the screen or blocks other apps.
 */
export function ReminderNotifier() {
  const { state, updateItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey } = useZonedNow();
  const [ringing, setRinging] = useState<ReminderItem[]>([]);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const items = buildReminderItems(state, dateKey).filter((item) => !item.done);
      const { active, expiredKeys } = splitSnoozes(readSnoozes(), now);
      if (expiredKeys.length > 0) writeSnoozes(active);
      const expiredSet = new Set(expiredKeys);
      const notified = new Set(readNotified());
      let notifiedChanged = false;
      for (const key of expiredKeys) {
        if (notified.delete(key)) notifiedChanged = true;
      }

      const due = items.filter((item) => {
        const key = reminderKey(item);
        if (active[key]) return false;
        return expiredSet.has(key) || isReminderDueNow(item, state.settings.timezone, now);
      });

      const fresh: ReminderItem[] = [];
      for (const item of due) {
        const key = reminderKey(item);
        if (notified.has(key)) continue;
        notified.add(key);
        notifiedChanged = true;
        fresh.push(item);
      }
      if (notifiedChanged) writeNotified(notified);
      if (fresh.length === 0) return;

      for (const item of fresh) {
        toast(`Reminder: ${item.title}`, 'info');
        if (state.settings.browserNotifications) {
          void showSystemNotification('The Living Planner', {
            body: `${item.title} · ${item.detail}`,
            tag: reminderKey(item),
            data: { url: item.path },
          });
        }
      }

      const toRing = fresh.filter((item) => state.settings.reminderSound && item.ring !== false);
      if (toRing.length > 0) {
        setRinging((prev) => {
          const keys = new Set(prev.map(reminderKey));
          const next = [...prev];
          for (const item of toRing) {
            const key = reminderKey(item);
            if (!keys.has(key)) {
              keys.add(key);
              next.push(item);
            }
          }
          return next;
        });
      }
    };

    const initial = window.setTimeout(check, 1800);
    const timer = window.setInterval(check, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [state, dateKey, toast]);

  const current = ringing[0];
  const currentKey = current ? reminderKey(current) : '';

  useEffect(() => {
    if (!currentKey || !state.settings.reminderSound) return;
    vibrateReminder();
    const handle = startReminderChime();
    return () => {
      handle.stop();
      stopVibration();
    };
  }, [currentKey, state.settings.reminderSound]);

  const removeFromRing = (item: ReminderItem) => {
    const key = reminderKey(item);
    setRinging((prev) => prev.filter((entry) => reminderKey(entry) !== key));
  };

  const dismiss = (item: ReminderItem) => {
    removeFromRing(item);
  };

  const snooze = (item: ReminderItem) => {
    const now = new Date();
    const snoozes = readSnoozes();
    snoozes[reminderKey(item)] = snoozeUntil(reminderKey(item), SNOOZE_MINUTES, now);
    writeSnoozes(snoozes);
    removeFromRing(item);
    toast(`Snoozed for ${SNOOZE_MINUTES} minutes — no rush.`, 'info');
  };

  const markDone = (item: ReminderItem) => {
    if (item.kind === 'manual') {
      updateItem('reminders', item.id.replace('manual:', ''), { done: true });
    } else if (item.kind === 'task') {
      updateItem('tasks', item.id.split(':')[1], { done: true, completedAt: nowIso() });
    } else if (item.kind === 'milestone') {
      updateItem('milestones', item.id.split(':')[1], { done: true, completedAt: nowIso() });
    }
    removeFromRing(item);
    toast('Marked done — nicely done.', 'success');
  };

  if (!current) return null;

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Reminder: ${current.title}`}
      className="fixed inset-x-3 bottom-[76px] z-[75] mx-auto max-w-md rounded-[26px] border border-white/80 bg-[#fdfafc]/95 p-4 shadow-lift backdrop-blur-md animate-fade-up sm:p-5 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[380px]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]">
          <BellRing size={18} className="animate-pulse" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">A gentle nudge</p>
          <p className="mt-0.5 break-words font-display text-lg font-semibold leading-snug text-ink">{current.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-plum-500">
            {current.detail}
            {current.timed && current.time ? ` · ${formatTime12(current.time)}` : ''}
            {current.note ? ` · ${current.note}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dismiss(current)}
          className="icon-btn -mr-1 -mt-1 h-8 w-8 shrink-0"
          aria-label="Dismiss reminder"
        >
          <X size={16} />
        </button>
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {canComplete(current) && (
          <Button size="sm" onClick={() => markDone(current)}>
            <Check size={14} /> Mark done
          </Button>
        )}
        <Button size="sm" variant="soft" onClick={() => snooze(current)}>
          <Clock3 size={14} /> Snooze {SNOOZE_MINUTES} min
        </Button>
        <Button size="sm" variant="ghost" onClick={() => dismiss(current)}>
          Dismiss
        </Button>
      </div>
      {ringing.length > 1 && (
        <p className="mt-2.5 text-[11px] font-medium text-plum-400">
          +{ringing.length - 1} more {ringing.length - 1 === 1 ? 'nudge' : 'nudges'} waiting after this one.
        </p>
      )}
    </div>
  );
}
