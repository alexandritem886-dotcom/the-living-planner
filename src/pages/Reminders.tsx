import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, Bell, BellOff, BellRing, CalendarDays, CheckCircle2, CheckSquare, Clock3,
  Flag, ListTodo, Pencil, Plus, RotateCcw, Square, Target, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  buildReminderItems, reminderStatus, type ReminderItem,
} from '../lib/reminders';
import { formatMediumDate, formatTime12, makeId, nowIso, relativeDayLabel } from '../lib/dates';
import { previewReminderRing } from '../lib/reminderRing';
import { showSystemNotification } from '../lib/notify';
import type { Reminder } from '../types';
import {
  Button, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Toggle,
} from '../components/ui';

const KIND_ICONS = {
  task: ListTodo,
  event: CalendarDays,
  goal: Target,
  milestone: Flag,
  manual: Bell,
} as const;

function ReminderForm({
  reminder, defaultDate, onDone, onCancel,
}: {
  reminder?: Reminder | null;
  defaultDate: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const [title, setTitle] = useState(reminder?.title ?? '');
  const [date, setDate] = useState(reminder?.date ?? defaultDate);
  const [time, setTime] = useState(reminder?.time ?? '09:00');
  const [note, setNote] = useState(reminder?.note ?? '');
  const [ring, setRing] = useState(reminder?.ring ?? true);

  const submit = () => {
    if (!title.trim()) { toast('Give the reminder a short title.', 'error'); return; }
    if (!date) { toast('Choose a date for the reminder.', 'error'); return; }
    if (!time) { toast('Choose a time for the reminder.', 'error'); return; }
    const payload = { title: title.trim(), date, time, note: note.trim() || undefined, ring };
    if (reminder) {
      updateItem('reminders', reminder.id, payload);
      toast('Reminder updated');
    } else {
      addItem('reminders', { id: makeId('rem'), createdAt: nowIso(), done: false, ...payload });
      toast('Reminder set');
    }
    onDone();
  };

  return (
    <div className="space-y-4">
      <Field label="What should I remind you about?" required>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="e.g. Call Mum before dinner" autoFocus maxLength={140} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <Field label="Time" required hint="Reminders appear in-app and, if enabled, as browser notifications while the planner is open.">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" />
        </Field>
      </div>
      <Field label="Note (optional)">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="input resize-none" placeholder="Any extra detail you want alongside the nudge…" />
      </Field>
      <div className="rounded-2xl border border-plum-100 bg-white/60 p-3.5">
        <Toggle
          checked={ring}
          onChange={setRing}
          label="Ring & vibrate when due"
          description="Plays a short, gentle chime and vibrates on supported devices while the planner is open. You can always snooze or dismiss the card."
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit}><BellRing size={15} /> {reminder ? 'Save changes' : 'Set reminder'}</Button>
      </div>
    </div>
  );
}

export default function Reminders() {
  const { state, update, updateItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today, minutes } = useZonedNow();

  const [formState, setFormState] = useState<{ open: boolean; reminder?: Reminder | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Reminder | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => (
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  ));

  const items = useMemo(() => buildReminderItems(state, today), [state, today]);

  const pending = items.filter((item) => !item.done);
  const overdue = pending.filter((item) => reminderStatus(item, today, minutes) === 'overdue');
  const dueToday = pending.filter((item) => reminderStatus(item, today, minutes) === 'today');
  const upcoming = pending.filter((item) => reminderStatus(item, today, minutes) === 'upcoming');
  const completed = items.filter((item) => item.done);
  const autoCount = pending.filter((item) => item.auto).length;
  const manualPending = pending.filter((item) => !item.auto).length;
  const hiddenCount = state.settings.dismissedAuto.length;

  const notificationsOn = state.settings.browserNotifications && permission === 'granted';

  const toggleNotifications = async (next: boolean) => {
    if (!next) {
      update((prev) => ({ settings: { ...prev.settings, browserNotifications: false } }));
      toast('Browser notifications turned off', 'info');
      return;
    }
    if (typeof Notification === 'undefined') {
      toast('This browser does not support system notifications. In-app reminder toasts still work.', 'error');
      return;
    }
    try {
      const result = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        update((prev) => ({ settings: { ...prev.settings, browserNotifications: true } }));
        toast('Browser notifications enabled');
      } else {
        update((prev) => ({ settings: { ...prev.settings, browserNotifications: false } }));
        toast(
          result === 'denied'
            ? 'Notifications are blocked in your browser settings. You can re-allow them from the site permissions menu.'
            : 'Permission was not granted. In-app reminder toasts still work.',
          'info',
        );
      }
    } catch {
      toast('Could not request notification permission in this browser.', 'error');
    }
  };

  const sendTest = async () => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const result = await showSystemNotification('The Living Planner', {
      body: 'Browser reminders are working. You will see these nudges while the planner is open.',
      tag: 'test-notification',
    });
    if (result === 'unsupported') toast('This browser blocked the test notification.', 'error');
    else toast('Test notification sent', 'info');
  };

  const setReminderSound = (next: boolean) => {
    update((prev) => ({ settings: { ...prev.settings, reminderSound: next } }));
    toast(next ? 'Ringing reminders on — due reminders will chime gently.' : 'Ringing reminders off — you’ll still see a quiet toast.', 'info');
  };

  const previewSound = () => {
    previewReminderRing();
    toast('Playing a short preview chime — it stops by itself.', 'info');
  };

  const dismissAuto = (id: string) => {
    update((prev) => ({
      settings: {
        ...prev.settings,
        dismissedAuto: Array.from(new Set([...prev.settings.dismissedAuto, id])),
      },
    }));
    toast('Reminder hidden — the original item is untouched.', 'info');
  };

  const restoreHidden = () => {
    update((prev) => ({ settings: { ...prev.settings, dismissedAuto: [] } }));
    toast('Hidden reminders restored');
  };

  const completeAutoTask = (item: ReminderItem) => {
    const taskId = item.id.split(':')[1];
    if (!taskId) return;
    updateItem('tasks', taskId, { done: true, completedAt: nowIso() });
    toast('Task completed — nicely done.');
  };

  const toggleManualDone = (item: ReminderItem) => {
    if (item.kind !== 'manual') return;
    const reminderId = item.id.replace('manual:', '');
    updateItem('reminders', reminderId, { done: !item.done });
    toast(item.done ? 'Reminder reopened' : 'Reminder marked done');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    update((prev) => ({ reminders: prev.reminders.filter((r) => r.id !== deleteTarget.id) }));
    toast('Custom reminder deleted', 'info');
  };

  const renderItem = (item: ReminderItem) => {
    const Icon = KIND_ICONS[item.kind];
    const manual = !item.auto;
    const linkedReminder = manual ? state.reminders.find((r) => `manual:${r.id}` === item.id) : undefined;
    const status = reminderStatus(item, today, minutes);
    const statusChip = item.done
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : status === 'overdue'
        ? 'border-rose-200 bg-rose-50 text-rose-600'
        : status === 'today'
          ? 'border-transparent bg-[var(--accent-soft)] text-[var(--accent)]'
          : 'border-plum-200 bg-white/70 text-plum-500';
    const statusLabel = item.done ? 'Done' : status === 'overdue' ? 'Past due' : status === 'today' ? 'Today' : 'Upcoming';

    return (
      <li key={item.id} className={`flex items-start gap-3 px-4 py-3.5 transition sm:px-5 ${item.done ? 'bg-plum-50/25' : 'hover:bg-plum-50/40'}`}>
        {manual ? (
          <button
            type="button"
            onClick={() => toggleManualDone(item)}
            className={`mt-0.5 shrink-0 rounded-lg transition ${item.done ? 'text-emerald-500' : 'text-plum-300 hover:text-[var(--accent)]'}`}
            aria-label={item.done ? `Reopen reminder ${item.title}` : `Mark reminder ${item.title} done`}
            aria-pressed={item.done}
          >
            {item.done ? <CheckSquare size={20} /> : <Square size={20} />}
          </button>
        ) : item.kind === 'task' ? (
          <button
            type="button"
            onClick={() => completeAutoTask(item)}
            className="mt-0.5 shrink-0 text-plum-300 transition hover:text-emerald-500"
            aria-label={`Complete task ${item.title}`}
            title="Mark the task done"
          >
            <CheckCircle2 size={20} />
          </button>
        ) : (
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Icon size={14} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className={`text-sm font-semibold leading-snug ${item.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{item.title}</p>
            {manual && <span className="chip chip-soft px-2 py-0.5 text-[10px]">Custom</span>}
            {manual && item.ring !== false && (
              <span className="chip chip-soft px-2 py-0.5 text-[10px]"><BellRing size={10} /> Rings</span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-plum-500">
            {item.detail}{item.note ? ` · ${item.note}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusChip}`}>{statusLabel}</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-plum-400">
              <Clock3 size={11} /> {relativeDayLabel(item.date, today)}{item.timed && item.time ? ` · ${formatTime12(item.time)}` : ' · anytime'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!manual && (
            <Link to={item.path} className="icon-btn h-8 w-8" aria-label={`Open ${item.title}`} title="Open">
              <ArrowUpRight size={15} />
            </Link>
          )}
          {linkedReminder && (
            <>
              <button type="button" onClick={() => setFormState({ open: true, reminder: linkedReminder })} className="icon-btn h-8 w-8" aria-label={`Edit reminder ${item.title}`} title="Edit">
                <Pencil size={14} />
              </button>
              <button type="button" onClick={() => setDeleteTarget(linkedReminder)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete reminder ${item.title}`} title="Delete">
                <Trash2 size={14} />
              </button>
            </>
          )}
          {!manual && !item.done && (
            <button type="button" onClick={() => dismissAuto(item.id)} className="icon-btn h-8 w-8" aria-label={`Hide reminder ${item.title}`} title="Hide this reminder">
              <BellOff size={14} />
            </button>
          )}
        </div>
      </li>
    );
  };

  const Section = ({ title, hint, list, tone }: { title: string; hint: string; list: ReminderItem[]; tone: string }) => (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-plum-100/70 px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
          <p className="text-xs text-plum-400">{hint}</p>
        </div>
        <span className={`inline-flex min-w-7 items-center justify-center rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{list.length}</span>
      </div>
      <ul className="divide-y divide-plum-100/60">{list.map(renderItem)}</ul>
    </section>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Gentle nudges, never noise"
        title="Reminders & Notifications"
        description="Automatic reminders appear from dated tasks, events, goals and milestones, alongside your own custom reminders. Hide anything you don’t need — your original items stay exactly as they are."
        actions={<Button onClick={() => setFormState({ open: true, reminder: null })}><Plus size={16} /> New reminder</Button>}
      />

      <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card-tight">
            <p className="stat-label">Needs attention</p>
            <p className="stat-value mt-1.5">{overdue.length + dueToday.length}</p>
            <p className="mt-1 text-xs text-plum-400">{overdue.length} past due · {dueToday.length} today</p>
          </div>
          <div className="card-tight">
            <p className="stat-label">Upcoming</p>
            <p className="stat-value mt-1.5">{upcoming.length}</p>
            <p className="mt-1 text-xs text-plum-400">Future nudges waiting</p>
          </div>
          <div className="card-tight">
            <p className="stat-label">Automatic</p>
            <p className="stat-value mt-1.5">{autoCount}</p>
            <p className="mt-1 text-xs text-plum-400">From tasks, events &amp; goals</p>
          </div>
          <div className="card-tight">
            <p className="stat-label">Custom</p>
            <p className="stat-value mt-1.5">{manualPending}</p>
            <p className="mt-1 text-xs text-plum-400">{state.reminders.length} written in total</p>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]">
              <BellRing size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <Toggle
                checked={notificationsOn}
                onChange={(next) => { void toggleNotifications(next); }}
                disabled={permission === 'unsupported'}
                label="Browser notifications"
                description={
                  permission === 'unsupported'
                    ? 'Not supported in this browser — in-app toasts still appear.'
                    : permission === 'denied' && state.settings.browserNotifications
                      ? 'Blocked in browser settings. Re-allow notifications for this site to switch back on.'
                      : 'Show a system notification when a reminder becomes due while the planner is open.'
                }
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="chip chip-soft">Permission: {permission === 'unsupported' ? 'unsupported' : permission}</span>
                {notificationsOn && (
                  <Button variant="soft" size="sm" onClick={() => { void sendTest(); }}>Send a test</Button>
                )}
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-plum-400">
                The planner is local-first and has no push server, so notifications are checked while this app is open in a tab or installed window. In-app toasts always work.
              </p>
              <div className="mt-3.5 border-t border-plum-100/70 pt-3.5">
                <Toggle
                  checked={state.settings.reminderSound}
                  onChange={setReminderSound}
                  label="Ring & vibrate when due"
                  description="Plays a gentle chime (stops by itself after 15 seconds) and vibrates on supported devices for reminders marked as ringing, with a card you can snooze for 10 minutes, dismiss or mark done."
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Button variant="soft" size="sm" onClick={previewSound}><BellRing size={14} /> Preview ring</Button>
                  <span className="text-[11px] text-plum-400">A nudge, never a lock: the card never blocks the screen.</span>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-plum-400">
                A web app can’t run in the background or block other apps on your phone — and it shouldn’t try to. Nudges only appear while the planner is open, and you can turn sounds off here or per reminder whenever you like.
              </p>
            </div>
          </div>
        </div>
      </div>

      {hiddenCount > 0 && (
        <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <p className="text-sm text-plum-600">
            <span className="font-semibold text-ink">{hiddenCount}</span> automatic {hiddenCount === 1 ? 'reminder is' : 'reminders are'} hidden. Hiding never deletes your tasks, events or goals.
          </p>
          <Button variant="soft" size="sm" onClick={restoreHidden}><RotateCcw size={14} /> Restore hidden reminders</Button>
        </div>
      )}

      {pending.length === 0 && completed.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Bell}
            title="All quiet — no reminders right now"
            description="Add due dates to tasks, schedule events or goals, or set a custom reminder for anything you want a gentle nudge about. Everything you add shows up here automatically."
            action={<Button onClick={() => setFormState({ open: true, reminder: null })}><Plus size={15} /> Create a custom reminder</Button>}
          />
        </div>
      ) : (
        <div className="space-y-5">
          {overdue.length > 0 && (
            <Section title="Past due" hint="Still open — reschedule, complete or hide them without guilt." list={overdue} tone="bg-rose-100 text-rose-600" />
          )}
          {dueToday.length > 0 && (
            <Section title="Today" hint={`Nudges for ${formatMediumDate(today)}`} list={dueToday} tone="bg-[var(--accent-soft)] text-[var(--accent)]" />
          )}
          {upcoming.length > 0 && (
            <Section title="Coming up" hint="Sorted by date, then time." list={upcoming} tone="bg-plum-100 text-plum-600" />
          )}
          {pending.length === 0 && (
            <div className="card px-5 py-6 text-center text-sm text-plum-500">
              Nothing pending — you’re all caught up. New reminders will appear here as dates approach.
            </div>
          )}
          {completed.length > 0 && (
            <Section title="Completed custom reminders" hint="Kept for reference until you delete them." list={completed} tone="bg-emerald-50 text-emerald-600" />
          )}
        </div>
      )}

      <Modal
        open={formState.open}
        onClose={() => setFormState({ open: false, reminder: null })}
        title={formState.reminder ? 'Edit reminder' : 'New reminder'}
        subtitle={formState.reminder ? undefined : 'A little note to your future self.'}
        size="md"
      >
        <ReminderForm
          reminder={formState.reminder}
          defaultDate={today}
          onDone={() => setFormState({ open: false, reminder: null })}
          onCancel={() => setFormState({ open: false, reminder: null })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete this reminder?"
        description={deleteTarget ? `“${deleteTarget.title}” will be removed permanently.` : ''}
        confirmLabel="Delete reminder"
        danger
      />
    </div>
  );
}
