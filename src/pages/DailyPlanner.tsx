import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, ListTodo, MapPin,
  Moon, Pencil, Plus, Repeat2, Save, SkipForward, Sparkles, Sun, Trash2, X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useUI } from '../context/UIContext';
import { useZonedNow } from '../lib/hooks';
import {
  addDays, formatDateKey, formatLongDate, formatShortDate, formatTime12, formatTimeRange, isValidDateKey,
  makeId, nowIso, weekdayIndex,
} from '../lib/dates';
import {
  getDailyPlan, upsertDailyPlan,
} from '../lib/planning';
import {
  getRoutineOccurrence, routineCadenceLabel,
} from '../lib/routines';
import { resolveTheme } from '../data/themes';
import { EVENT_CATEGORIES, PRIORITY_META } from '../data/constants';
import type { PlannerEvent, Task } from '../types';
import { EventForm } from '../components/forms/EventForm';
import {
  BotanicalDecoration, Button, ConfirmDialog, EmptyState, Modal, ThemeIcon,
} from '../components/ui';

export default function DailyPlanner() {
  const { state, update, updateItem } = usePlanner();
  const { toast } = useToast();
  const { openQuickAdd } = useUI();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramDate = searchParams.get('date');
  const date = paramDate && isValidDateKey(paramDate) ? paramDate : today;

  const plan = getDailyPlan(state, date);
  const theme = resolveTheme(state.settings, date);
  const isToday = date === today;

  const [intention, setIntention] = useState(plan.intention);
  const [gratitude, setGratitude] = useState(plan.gratitude);
  const [reflection, setReflection] = useState(plan.reflection);
  const [eventModal, setEventModal] = useState<{ open: boolean; event?: PlannerEvent | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<PlannerEvent | null>(null);

  useEffect(() => {
    const next = getDailyPlan(state, date);
    setIntention(next.intention);
    setGratitude(next.gratitude);
    setReflection(next.reflection);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const setDate = (next: string) => setSearchParams({ date: next }, { replace: true });

  const mutatePlan = (patch: Partial<typeof plan>) => {
    update((prev) => {
      const current = getDailyPlan(prev, date);
      return { dailyPlans: upsertDailyPlan(prev.dailyPlans, { ...current, ...patch }) };
    });
  };

  const saveNotes = (silent = false) => {
    mutatePlan({ intention: intention.trim(), gratitude: gratitude.trim(), reflection: reflection.trim() });
    if (!silent) toast('Daily notes saved');
  };

  const events = useMemo(
    () => state.events
      .filter((e) => e.date === date)
      .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00')),
    [state.events, date],
  );

  const priorityTasks = plan.priorityTaskIds
    .map((id) => state.tasks.find((t) => t.id === id))
    .filter((t): t is Task => Boolean(t));
  const openTasks = state.tasks.filter((t) => !t.done);

  const addPriority = (taskId: string) => {
    if (!taskId || plan.priorityTaskIds.includes(taskId)) return;
    if (plan.priorityTaskIds.length >= 3) {
      toast('Three priorities is plenty. Remove one before adding another.', 'info');
      return;
    }
    mutatePlan({ priorityTaskIds: [...plan.priorityTaskIds, taskId] });
  };
  const removePriority = (taskId: string) => mutatePlan({ priorityTaskIds: plan.priorityTaskIds.filter((id) => id !== taskId) });

  const toggleTask = (task: Task) => {
    const next = !task.done;
    updateItem('tasks', task.id, { done: next, completedAt: next ? nowIso() : undefined });
    if (next) toast('Task complete — gently well done.');
  };

  const otherTasks = state.tasks.filter((t) => !t.done && t.dueDate === date && !plan.priorityTaskIds.includes(t.id));

  const routineItems = state.routines
    .filter((r) => !r.archived)
    .map((routine) => ({ routine, occ: getRoutineOccurrence(routine, date, state.routineLogs, state.routineReschedules) }))
    .filter(({ occ }) => occ.scheduled && occ.status !== 'rescheduled');

  const setRoutineLog = (routineId: string, status: 'done' | 'skipped' | null) => {
    update((prev) => {
      const filtered = prev.routineLogs.filter((l) => !(l.routineId === routineId && l.date === date));
      return {
        routineLogs: status
          ? [...filtered, { id: makeId('rlog'), routineId, date, status, createdAt: nowIso() }]
          : filtered,
      };
    });
  };

  const deleteEvent = () => {
    if (!deleteTarget) return;
    update((prev) => ({ events: prev.events.filter((e) => e.id !== deleteTarget.id) }));
    toast('Removed from your day', 'info');
  };

  const isBufferDay = state.settings.bufferDays.includes(weekdayIndex(date));
  const doneRoutines = routineItems.filter(({ occ }) => occ.status === 'done').length;
  const categoryColor = (event: PlannerEvent) => event.color || 'var(--accent)';

  return (
    <div>
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">{isToday ? 'Today' : formatDateKey(date, { weekday: 'long' })} · Daily Planner</p>
          <h1 className="page-title mt-1.5">{formatLongDate(date)}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-plum-500">
            Shape the day gently: a few priorities, a little structure, room to breathe.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-white/80 bg-white/70 p-1 shadow-sm">
            <button type="button" onClick={() => setDate(addDays(date, -1))} className="icon-btn h-9 w-9" aria-label="Previous day"><ChevronLeft size={18} /></button>
            <input
              type="date"
              value={date}
              onChange={(e) => { if (e.target.value && isValidDateKey(e.target.value)) setDate(e.target.value); }}
              className="w-[138px] rounded-full bg-transparent px-1 py-1.5 text-sm font-semibold text-plum-700 outline-none"
              aria-label="Choose a date"
            />
            <button type="button" onClick={() => setDate(addDays(date, 1))} className="icon-btn h-9 w-9" aria-label="Next day"><ChevronRight size={18} /></button>
          </div>
          {!isToday && <Button variant="soft" size="sm" onClick={() => setDate(today)}><CalendarDays size={14} /> Today</Button>}
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left column */}
        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <p className="eyebrow">Inner compass</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Day plan</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><Sun size={19} /></span>
            </div>
            <div className="space-y-3.5">
              <label className="block">
                <span className="label">Intention for today</span>
                <textarea
                  value={intention}
                  onChange={(e) => setIntention(e.target.value)}
                  onBlur={() => saveNotes(true)}
                  rows={2}
                  className="input resize-none"
                  placeholder="How do you want to move through today?"
                />
              </label>
              <label className="block">
                <span className="label">Three small gratitudes</span>
                <textarea
                  value={gratitude}
                  onChange={(e) => setGratitude(e.target.value)}
                  onBlur={() => saveNotes(true)}
                  rows={2}
                  className="input resize-none"
                  placeholder="What is already quietly good?"
                />
              </label>
              <label className="block">
                <span className="label">Evening reflection</span>
                <textarea
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  onBlur={() => saveNotes(true)}
                  rows={4}
                  className="input resize-none leading-relaxed"
                  placeholder="What stayed with you? What are you proud of? Come back in the evening."
                />
              </label>
            </div>
            <div className="mt-3 flex justify-end">
              <Button size="sm" onClick={() => saveNotes(false)}><Save size={14} /> Save day plan</Button>
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Top three</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Today’s priorities</h2>
              </div>
              <Button variant="soft" size="sm" onClick={() => openQuickAdd('task', { date })}><Plus size={14} /> Task</Button>
            </div>

            {priorityTasks.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-plum-200 bg-white/45 px-4 py-4 text-sm leading-relaxed text-plum-500">
                Choose up to three tasks that would make today feel meaningful. Everything else can wait without guilt.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {priorityTasks.map((task, index) => (
                  <li key={task.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-display text-sm font-bold text-[var(--accent)]">{index + 1}</span>
                    <button type="button" onClick={() => toggleTask(task)} className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-plum-300 text-transparent transition hover:border-[var(--accent)] hover:text-[var(--accent)]" aria-label={`Toggle "${task.title}"`}>
                      <Check size={12} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-snug ${task.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={`chip ${PRIORITY_META[task.priority]?.className ?? 'chip-soft'}`}>{PRIORITY_META[task.priority]?.label}</span>
                        {task.dueDate && <span className="text-[11px] text-plum-400">{formatShortDate(task.dueDate)}</span>}
                      </div>
                    </div>
                    <button type="button" onClick={() => removePriority(task.id)} className="rounded-full p-1 text-plum-300 transition hover:bg-plum-100 hover:text-plum-600" aria-label={`Remove "${task.title}" from priorities`}>
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ol>
            )}

            {plan.priorityTaskIds.length < 3 && openTasks.length > 0 && (
              <select
                value=""
                onChange={(e) => addPriority(e.target.value)}
                className="input input-sm mt-3"
                aria-label="Add an existing task as a priority"
              >
                <option value="">+ Add an existing task as priority…</option>
                {openTasks.filter((t) => !plan.priorityTaskIds.includes(t.id)).map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            )}
          </section>

          <section className="hero-panel relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft">
            <BotanicalDecoration className="absolute -right-6 -bottom-8 h-36 w-36 text-[var(--accent)] opacity-50" />
            <div className="relative">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)]"><ThemeIcon name={theme.icon} size={18} /></span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-plum-500">Theme of this day</p>
                  <p className="font-display text-xl font-semibold leading-tight text-[var(--theme-ink)]">{theme.name}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-plum-700">{theme.prompt}</p>
              <p className="mt-3 font-hand text-xl leading-snug text-[var(--accent)]">{theme.message}</p>
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="eyebrow">Time blocks &amp; happenings</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Today’s rhythm</h2>
              </div>
              <Button size="sm" onClick={() => setEventModal({ open: true, event: null })}><Plus size={14} /> Add event or block</Button>
            </div>

            <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-plum-50/80 px-4 py-3 text-xs font-medium text-plum-600">
              <span className="inline-flex items-center gap-1.5"><Sun size={14} className="text-amber-500" /> Wake {formatTime12(state.settings.wakeTime)}</span>
              <span className="inline-flex items-center gap-1.5"><Moon size={14} className="text-indigo-400" /> Sleep {formatTime12(state.settings.sleepTime)}</span>
              <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} className="text-[var(--accent)]" /> {isBufferDay ? `Buffer ${formatTime12(state.settings.bufferStart)}–${formatTime12(state.settings.bufferEnd)}` : 'Open day — mostly free'}</span>
            </div>

            {events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="A spacious, unscheduled day"
                description="Add a lecture, meeting or a focus time block. You can also leave the page open and let the day unfold."
                action={<Button size="sm" onClick={() => setEventModal({ open: true, event: null })}><Plus size={14} /> Add an event or time block</Button>}
              />
            ) : (
              <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-[68px] before:top-4 before:w-px before:bg-plum-200/80 sm:before:left-[84px]">
                {events.map((event) => (
                  <li key={event.id} className="relative flex gap-3 sm:gap-4">
                    <div className="w-[58px] shrink-0 pt-3 text-right sm:w-[74px]">
                      <p className="text-xs font-bold text-plum-700">{event.startTime ? formatTime12(event.startTime) : 'Anytime'}</p>
                      {event.endTime && <p className="mt-0.5 text-[10px] font-medium text-plum-400">{formatTime12(event.endTime)}</p>}
                    </div>
                    <span className="relative z-10 mt-4 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-[#fdfafc]" style={{ backgroundColor: categoryColor(event) }} />
                    <div
                      className="min-w-0 flex-1 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm"
                      style={{ borderLeft: `4px solid ${categoryColor(event)}` }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold leading-snug text-ink">{event.title}</h3>
                            {event.kind === 'block' && <span className="chip chip-accent">Time block</span>}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plum-500">
                            <span className="inline-flex items-center gap-1"><Clock size={12} /> {formatTimeRange(event.startTime, event.endTime)}</span>
                            <span>{event.category}</span>
                            {event.location && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {event.location}</span>}
                          </div>
                          {event.notes && <p className="mt-2 text-sm leading-relaxed text-plum-600">{event.notes}</p>}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button type="button" onClick={() => setEventModal({ open: true, event })} className="icon-btn h-8 w-8" aria-label={`Edit ${event.title}`}><Pencil size={14} /></button>
                          <button type="button" onClick={() => setDeleteTarget(event)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${event.title}`}><Trash2 size={14} /></button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card card-pad">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="eyebrow">Also on your plate</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Tasks due today</h2>
                </div>
                <span className="chip chip-soft">{otherTasks.length}</span>
              </div>
              {otherTasks.length === 0 ? (
                <p className="text-sm leading-relaxed text-plum-500">
                  {plan.priorityTaskIds.length > 0 ? 'Everything due today is already among your priorities.' : 'No other tasks are due today. A clear list is a lovely thing.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {otherTasks.map((task) => (
                    <li key={task.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-2.5">
                      <button type="button" onClick={() => toggleTask(task)} className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-plum-300 text-transparent transition hover:border-[var(--accent)] hover:text-[var(--accent)]" aria-label={`Complete "${task.title}"`}>
                        <Check size={12} strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug text-ink">{task.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {task.dueTime && <span className="text-[11px] text-plum-400">{formatTime12(task.dueTime)}</span>}
                          {task.category && <span className="text-[11px] text-plum-400">{task.category}</span>}
                        </div>
                      </div>
                      <button type="button" onClick={() => addPriority(task.id)} className="chip chip-soft hover:border-plum-300" title="Add to today’s top three"><Plus size={11} /> Focus</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex justify-end">
                <Button variant="ghost" size="sm" onClick={() => openQuickAdd('task', { date })}><Plus size={14} /> Add a task for this day</Button>
              </div>
            </section>

            <section className="card card-pad">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="eyebrow">Gentle anchors</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Routines today</h2>
                </div>
                {routineItems.length > 0 && <span className="chip chip-accent">{doneRoutines}/{routineItems.length} done</span>}
              </div>
              {routineItems.length === 0 ? (
                <div>
                  <p className="text-sm leading-relaxed text-plum-500">No routines fall on this day. Rest, or add a gentle anchor to your rhythm.</p>
                  <Button variant="soft" size="sm" className="mt-3" onClick={() => openQuickAdd('routine')}><Plus size={14} /> Add routine</Button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {routineItems.map(({ routine, occ }) => {
                    const done = occ.status === 'done';
                    const skipped = occ.status === 'skipped';
                    return (
                      <li key={routine.id} className="flex items-center gap-2 rounded-2xl border border-plum-100/70 bg-white/65 px-3 py-2.5">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: routine.color }} />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-semibold ${done ? 'text-plum-400 line-through' : 'text-ink'}`}>{routine.title}</p>
                          <p className="truncate text-[11px] text-plum-400">
                            {routine.timeOfDay ? `${formatTime12(routine.timeOfDay)} · ` : ''}{routineCadenceLabel(routine)}{occ.movedFrom ? ` · moved from ${formatShortDate(occ.movedFrom)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRoutineLog(routine.id, done ? null : 'done')}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${done ? 'border-transparent text-white' : 'border-plum-200 text-plum-400 hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                          style={done ? { background: 'linear-gradient(120deg, var(--accent), var(--accent-2))' } : undefined}
                          aria-label={done ? `Undo ${routine.title}` : `Complete ${routine.title}`}
                        >
                          <Check size={15} strokeWidth={2.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRoutineLog(routine.id, skipped ? null : 'skipped')}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${skipped ? 'border-amber-200 bg-amber-50 text-amber-600' : 'border-plum-200 text-plum-400 hover:border-amber-300 hover:text-amber-600'}`}
                          aria-label={skipped ? `Unskip ${routine.title}` : `Skip ${routine.title} today`}
                          title="Skip today — no guilt"
                        >
                          <SkipForward size={14} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-3 flex justify-end">
                <Link to="/routines" className="link inline-flex items-center gap-1 text-xs">All routines &amp; history <ArrowRight size={12} /></Link>
              </div>
            </section>
          </div>
        </div>
      </div>

      <Modal
        open={eventModal.open}
        onClose={() => setEventModal({ open: false })}
        title={eventModal.event ? 'Edit schedule item' : 'Add to your day'}
        subtitle={formatLongDate(date)}
        size="md"
      >
        <EventForm
          event={eventModal.event}
          defaultDate={date}
          onDone={() => setEventModal({ open: false })}
          onCancel={() => setEventModal({ open: false })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteEvent}
        title="Remove this from your day?"
        description={deleteTarget ? `“${deleteTarget.title}” will be removed from ${formatLongDate(date)}. This cannot be undone.` : ''}
        confirmLabel="Remove"
        danger
      />
    </div>
  );
}
