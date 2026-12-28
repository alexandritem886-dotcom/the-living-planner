import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, ArrowUp, BadgeCheck, BellRing, BookOpen, CalendarDays, CalendarPlus,
  Check, CheckCircle2, Circle, Clock, Compass, Eye, EyeOff, FolderKanban, GraduationCap,
  LayoutGrid, ListChecks, Moon, NotebookPen, PenLine, Plus, Repeat2, RotateCcw,
  Settings2, Sparkles, Sun, SunMedium, Target, Trophy, X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useUI } from '../context/UIContext';
import { useZonedNow } from '../lib/hooks';
import {
  addDays, formatLongDate, formatShortDate, formatTime12, formatTimeRange, formatMinutes,
  getGreeting, makeId, nowIso, relativeDayLabel, weekdayIndex, weekStartKey, formatDateKey,
} from '../lib/dates';
import {
  DEFAULT_WIDGET_ORDER, MOOD_MAP, PRIORITY_META, WIDGET_META,
} from '../data/constants';
import { resolveTheme } from '../data/themes';
import {
  emptyWeeklyPlan, getDailyPlan, getWeeklyPlan, togglePriority, upsertWeeklyPlan,
} from '../lib/planning';
import {
  getRoutineOccurrence, getRoutineConsistency,
} from '../lib/routines';
import { taskCompletionSeries, weeklyOverview } from '../lib/analytics';
import { ensureSurprisePrompt } from '../lib/surprise';
import { getSurpriseCategories } from '../data/surprise';
import type { PriorityItem, Task, WidgetId } from '../types';
import {
  BotanicalDecoration, Button, EmptyState, Modal, ProgressBar, ProgressRing, StarField, ThemeIcon, Toggle,
} from '../components/ui';

/* ------------------------------ Hero greeting ----------------------------- */

function Hero() {
  const { state } = usePlanner();
  const { openQuickAdd } = useUI();
  const { dateKey, hour } = useZonedNow();
  const theme = resolveTheme(state.settings, dateKey);
  const greeting = getGreeting(hour);
  const firstName = state.settings.name.trim().split(/\s+/)[0];
  const isBufferDay = state.settings.bufferDays.includes(weekdayIndex(dateKey));

  const openTasksToday = state.tasks.filter((t) => !t.done && t.dueDate && t.dueDate <= dateKey).length;
  const eventsToday = state.events.filter((e) => e.date === dateKey).length;
  const routinesToday = state.routines.filter((r) => {
    if (r.archived) return false;
    const occ = getRoutineOccurrence(r, dateKey, state.routineLogs, state.routineReschedules);
    return occ.scheduled && occ.status !== 'rescheduled';
  });
  const routinesDone = routinesToday.filter((r) => getRoutineOccurrence(r, dateKey, state.routineLogs, state.routineReschedules).status === 'done').length;

  return (
    <section className="hero-panel relative mb-6 overflow-hidden rounded-[34px] border border-white/80 p-6 shadow-lift sm:p-8 lg:mb-7 lg:p-10">
      <BotanicalDecoration className="absolute -right-6 -top-4 h-64 w-64 text-[var(--accent)] opacity-75 sm:h-80 sm:w-80" />
      <StarField />
      <span className="washi -top-1.5 left-10 rotate-[-3deg] sm:left-16" />
      <div className="relative grid gap-8 xl:grid-cols-[1.45fr_1fr] xl:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/55 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--theme-ink)] backdrop-blur">
            <SunMedium size={13} className="text-[var(--accent)]" />
            {formatLongDate(dateKey)}
          </div>
          <h1 className="mt-4 max-w-2xl font-display text-[38px] font-semibold leading-[1.02] tracking-tight text-[var(--theme-ink)] sm:text-5xl lg:text-[56px]">
            {greeting}{firstName ? `, ${firstName}` : ''}.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-plum-700/90 sm:text-base">
            {theme.message}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => openQuickAdd('task', { date: dateKey })}>
              <CheckCircle2 size={16} /> New task
            </Button>
            <Button variant="soft" className="border-white/70 bg-white/70" onClick={() => openQuickAdd('event', { date: dateKey })}>
              <CalendarPlus size={16} /> Event
            </Button>
            <Button variant="soft" className="border-white/70 bg-white/70" onClick={() => openQuickAdd('note', { date: dateKey })}>
              <PenLine size={16} /> Note
            </Button>
            <Button variant="soft" className="border-white/70 bg-white/70" onClick={() => openQuickAdd('routine')}>
              <Repeat2 size={16} /> Routine
            </Button>
          </div>
        </div>

        <div className="rounded-[26px] border border-white/70 bg-white/55 p-5 shadow-soft backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--theme-ink)]/70">Today’s gentle shape</p>
            <span className="chip border-white/70 bg-white/65 text-[var(--theme-ink)]"><ThemeIcon name={theme.icon} size={12} /> {theme.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/60 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-plum-400"><Sun size={12} /> Wake</p>
              <p className="mt-1 font-display text-xl font-semibold text-[var(--theme-ink)]">{formatTime12(state.settings.wakeTime)}</p>
            </div>
            <div className="rounded-2xl bg-white/60 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-plum-400"><Moon size={12} /> Sleep</p>
              <p className="mt-1 font-display text-xl font-semibold text-[var(--theme-ink)]">{formatTime12(state.settings.sleepTime)}</p>
            </div>
            <div className="col-span-2 rounded-2xl bg-white/60 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-plum-400">{isBufferDay ? 'University buffer today' : 'Open day'}</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--theme-ink)]">
                {isBufferDay ? `${formatTime12(state.settings.bufferStart)} – ${formatTime12(state.settings.bufferEnd)}` : 'Mostly free — shape it gently'}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-plum-600">
            <span>{openTasksToday} task{openTasksToday === 1 ? '' : 's'} due</span>
            <span>{eventsToday} event{eventsToday === 1 ? '' : 's'}</span>
            <span>{routinesDone}/{routinesToday.length} routines</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- Theme widget ----------------------------- */

function ThemeWidget() {
  const { state } = usePlanner();
  const { dateKey } = useZonedNow();
  const theme = resolveTheme(state.settings, dateKey);
  return (
    <div className="hero-panel relative flex h-full flex-col overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft sm:p-6">
      <BotanicalDecoration className="absolute -bottom-6 -right-4 h-44 w-44 text-[var(--accent)] opacity-50" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)] shadow-sm">
            <ThemeIcon name={theme.icon} size={24} />
          </span>
          <div>
            <p className="eyebrow">{state.settings.themeMode === 'auto' ? 'Today’s theme · automatic' : 'Today’s theme · chosen by you'}</p>
            <h2 className="mt-1 font-display text-3xl font-semibold leading-none text-[var(--theme-ink)]">{theme.name}</h2>
            <p className="mt-1.5 text-sm text-plum-600">{theme.essence}</p>
          </div>
        </div>
        <Link to="/settings?tab=themes" className="btn btn-soft btn-sm border-white/70 bg-white/70">
          Theme gallery <ArrowRight size={13} />
        </Link>
      </div>
      <div className="relative mt-5 grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <p className="font-display text-xl font-medium leading-snug text-[var(--theme-ink)] sm:text-[22px]">“{theme.message}”</p>
        <div className="rounded-2xl border border-white/70 bg-white/55 px-4 py-3 backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-plum-400">A small prompt</p>
          <p className="mt-1.5 text-sm leading-relaxed text-plum-700">{theme.prompt}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Priorities widget --------------------------- */

function taskTogglePatch(task: Task, nextDone: boolean) {
  return { done: nextDone, completedAt: nextDone ? nowIso() : undefined };
}

function PrioritiesWidget() {
  const { state, updateItem } = usePlanner();
  const { toast } = useToast();
  const { openQuickAdd } = useUI();
  const { dateKey: today } = useZonedNow();
  const plan = getDailyPlan(state, today);

  const tasks = useMemo(() => {
    const focus = plan.priorityTaskIds
      .map((id) => state.tasks.find((t) => t.id === id))
      .filter((t): t is Task => Boolean(t) && !t!.done);
    const due = state.tasks
      .filter((t) => !t.done && t.dueDate && t.dueDate <= today)
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '') || (a.dueTime || '99').localeCompare(b.dueTime || '99'));
    const seen = new Set<string>();
    return [...focus, ...due].filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    }).slice(0, 6);
  }, [state.tasks, plan.priorityTaskIds, today]);

  const toggle = (task: Task) => {
    const next = !task.done;
    updateItem('tasks', task.id, taskTogglePatch(task, next));
    if (next) toast('A little win — task complete.');
  };

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Today’s focus</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Today’s priorities</h2>
        </div>
        <Button variant="soft" size="sm" onClick={() => openQuickAdd('task', { date: today })}>
          <Plus size={14} /> Add task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          compact
          icon={ListChecks}
          title="A clear page for today"
          description="Add a task due today, or choose your top three in the Daily Planner. Even one small step counts."
          action={<Button size="sm" onClick={() => openQuickAdd('task', { date: today })}><Plus size={14} /> Add today’s first task</Button>}
        />
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const overdue = task.dueDate && task.dueDate < today;
            const isFocus = plan.priorityTaskIds.includes(task.id);
            return (
              <li key={task.id} className="group flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-3 transition hover:border-plum-200 hover:bg-white">
                <button
                  type="button"
                  onClick={() => toggle(task)}
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-plum-300 text-transparent transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  aria-label={`Mark "${task.title}" complete`}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug text-ink">{task.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className={`chip ${PRIORITY_META[task.priority]?.className ?? 'chip-soft'}`}>{PRIORITY_META[task.priority]?.label ?? task.priority}</span>
                    {task.dueTime && <span className="chip chip-soft"><Clock size={11} /> {formatTime12(task.dueTime)}</span>}
                    {isFocus && <span className="chip chip-accent">Daily focus</span>}
                    {overdue && <span className="chip border-rose-200 bg-rose-50 text-rose-600">From {formatShortDate(task.dueDate!)}</span>}
                    {task.category && <span className="text-[11px] font-medium text-plum-400">{task.category}</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-between pt-4 text-xs">
        <span className="text-plum-400">Overdue tasks stay gently visible here.</span>
        <Link to="/daily" className="link inline-flex items-center gap-1">Daily planner <ArrowRight size={12} /></Link>
      </div>
    </div>
  );
}

/* ----------------------------- Routines widget ---------------------------- */

function RoutinesWidget() {
  const { state, update } = usePlanner();
  const { openQuickAdd } = useUI();
  const { dateKey: today } = useZonedNow();

  const activeRoutines = state.routines.filter((r) => !r.archived);
  const todayItems = activeRoutines
    .map((routine) => ({ routine, occ: getRoutineOccurrence(routine, today, state.routineLogs, state.routineReschedules) }))
    .filter(({ occ }) => occ.scheduled && occ.status !== 'rescheduled');
  const doneCount = todayItems.filter(({ occ }) => occ.status === 'done').length;
  const percent = todayItems.length ? Math.round((doneCount / todayItems.length) * 100) : 0;

  const setDone = (routineId: string, done: boolean) => {
    update((prev) => {
      const filtered = prev.routineLogs.filter((l) => !(l.routineId === routineId && l.date === today));
      return {
        routineLogs: done
          ? [...filtered, { id: makeId('rlog'), routineId, date: today, status: 'done' as const, createdAt: nowIso() }]
          : filtered,
      };
    });
  };

  const weeklyConsistency = activeRoutines.length
    ? Math.round(activeRoutines.reduce((sum, r) => sum + getRoutineConsistency(r, state.routineLogs, state.routineReschedules, today, 7).consistency, 0) / activeRoutines.length)
    : 0;

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Gentle rhythm</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Routine check-in</h2>
        </div>
        <Link to="/routines" className="btn btn-ghost btn-sm">View all <ArrowRight size={13} /></Link>
      </div>

      {activeRoutines.length === 0 ? (
        <EmptyState
          compact
          icon={Repeat2}
          title="No routines yet"
          description="Routines are gentle anchors, not rules. Start with one tiny thing you would like to repeat."
          action={<Button size="sm" onClick={() => openQuickAdd('routine')}><Plus size={14} /> Create a routine</Button>}
        />
      ) : (
        <>
          <div className="flex items-center gap-5">
            <ProgressRing value={percent} size={92} stroke={9} sublabel="today" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm leading-relaxed text-plum-600">
                {todayItems.length === 0
                  ? 'Nothing is scheduled for today. Rest is part of the rhythm too.'
                  : doneCount === todayItems.length
                    ? 'All done for today — enjoy the quiet that follows.'
                    : `${doneCount} of ${todayItems.length} complete. Every return counts.`}
              </p>
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-plum-400">
                  <span>7-day consistency</span><span>{weeklyConsistency}%</span>
                </div>
                <ProgressBar value={weeklyConsistency} />
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-2">
            {todayItems.slice(0, 5).map(({ routine, occ }) => {
              const done = occ.status === 'done';
              const skipped = occ.status === 'skipped';
              return (
                <li key={routine.id} className="flex items-center gap-3 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setDone(routine.id, !done)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${done ? 'border-transparent text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)]'}`}
                    style={done ? { background: 'linear-gradient(120deg, var(--accent), var(--accent-2))' } : undefined}
                    aria-label={done ? `Undo "${routine.title}"` : `Complete "${routine.title}"`}
                  >
                    <Check size={13} strokeWidth={3} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${done ? 'text-plum-400 line-through' : 'text-ink'}`}>{routine.title}</p>
                    <p className="text-[11px] font-medium text-plum-400">
                      {skipped ? 'Skipped today — that is okay' : routine.timeOfDay ? formatTime12(routine.timeOfDay) : routine.category}
                    </p>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: routine.color }} />
                </li>
              );
            })}
          </ul>
          {todayItems.length === 0 && (
            <p className="mt-3 rounded-2xl bg-plum-50 px-4 py-3 text-xs leading-relaxed text-plum-500">
              None of your routines fall on today. You can adjust schedules anytime in Routines &amp; Habits.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------ Events widget ----------------------------- */

function EventsWidget() {
  const { state } = usePlanner();
  const { openQuickAdd } = useUI();
  const { dateKey: today } = useZonedNow();
  const upcoming = useMemo(
    () => state.events
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'))
      .slice(0, 5),
    [state.events, today],
  );

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">On the horizon</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Upcoming events</h2>
        </div>
        <Button variant="soft" size="sm" onClick={() => openQuickAdd('event', { date: today })}>
          <Plus size={14} /> Add event
        </Button>
      </div>

      {upcoming.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarDays}
          title="Your calendar is open"
          description="Lectures, study blocks, gatherings and quiet time blocks will appear here as you add them."
          action={<Button size="sm" onClick={() => openQuickAdd('event', { date: today })}><Plus size={14} /> Add your first event</Button>}
        />
      ) : (
        <ul className="space-y-2.5">
          {upcoming.map((event) => {
            const isToday = event.date === today;
            const isBlock = event.kind === 'block';
            return (
              <li key={event.id} className="flex gap-3 rounded-2xl border border-plum-100/70 bg-white/65 p-3">
                <div
                  className="flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl px-1 py-2 text-center"
                  style={{ backgroundColor: `${event.color || 'var(--accent)'}18`, color: event.color || 'var(--accent)' }}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider">{isToday ? 'Today' : formatDateKey(event.date, { weekday: 'short' })}</span>
                  <span className="font-display text-2xl font-semibold leading-none">{event.date.slice(8)}</span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase">{formatDateKey(event.date, { month: 'short' })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{event.title}</p>
                  <p className="mt-1 text-xs text-plum-500">{formatTimeRange(event.startTime, event.endTime)}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className={`chip ${isBlock ? 'chip-accent' : 'chip-soft'}`}>{isBlock ? 'Time block' : event.category}</span>
                    {event.location && <span className="text-[11px] text-plum-400">{event.location}</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-end pt-4 text-xs">
        <Link to="/calendar" className="link inline-flex items-center gap-1">Open calendar <ArrowRight size={12} /></Link>
      </div>
    </div>
  );
}

/* ------------------------------- Goals widget ----------------------------- */

function GoalsWidget() {
  const { state } = usePlanner();
  const navigate = useNavigate();
  const active = useMemo(
    () => state.goals
      .filter((g) => g.status === 'active')
      .sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999'))
      .slice(0, 4),
    [state.goals],
  );

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Becoming</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Goal progress</h2>
        </div>
        <Button variant="soft" size="sm" onClick={() => navigate('/goals?new=1')}>
          <Plus size={14} /> New goal
        </Button>
      </div>

      {active.length === 0 ? (
        <EmptyState
          compact
          icon={Trophy}
          title="What are you growing toward?"
          description="Set a short-term, yearly or multi-year goal. It will stay with you across calendar years until you complete or archive it."
          action={<Button size="sm" onClick={() => navigate('/goals?new=1')}><Plus size={14} /> Create a goal</Button>}
        />
      ) : (
        <ul className="space-y-4">
          {active.map((goal) => (
            <li key={goal.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: goal.color }} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{goal.title}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-plum-400">
                      {goal.category}{goal.targetDate ? ` · by ${formatShortDate(goal.targetDate)}` : ' · open timeline'}
                    </p>
                  </div>
                </div>
                <span className="font-display text-2xl font-semibold leading-none" style={{ color: goal.color }}>{goal.progress}%</span>
              </div>
              <ProgressBar value={goal.progress} color={goal.color} className="mt-2.5" />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-end pt-4 text-xs">
        <Link to="/goals" className="link inline-flex items-center gap-1">All goals &amp; milestones <ArrowRight size={12} /></Link>
      </div>
    </div>
  );
}

/* ------------------------------ Weekly widget ----------------------------- */

function WeeklyWidget() {
  const { state, update } = usePlanner();
  const { dateKey: today } = useZonedNow();
  const start = weekStartKey(today, state.settings.weekStartsOn);
  const plan = getWeeklyPlan(state, start);
  const [text, setText] = useState('');
  const end = addDays(start, 6);

  const savePlan = (next: typeof plan) => update((prev) => ({ weeklyPlans: upsertWeeklyPlan(prev.weeklyPlans, next) }));

  const addPriority = () => {
    const clean = text.trim();
    if (!clean) return;
    const item: PriorityItem = { id: makeId('pri'), text: clean, done: false };
    savePlan({ ...plan, priorities: [...plan.priorities, item] });
    setText('');
  };

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{formatShortDate(start)} – {formatShortDate(end)}</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Weekly focus</h2>
        </div>
        <Link to="/weekly" className="btn btn-ghost btn-sm">Open week <ArrowRight size={13} /></Link>
      </div>

      <div className="mb-4 rounded-2xl bg-gradient-to-br from-[var(--accent-soft)]/70 to-[var(--accent-2-soft)]/60 px-4 py-3.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-plum-400">This week’s intention</p>
        <p className="mt-1 font-display text-xl font-medium leading-snug text-[var(--theme-ink)]">
          {plan.intention ? `“${plan.intention}”` : 'What feeling would you like this week to hold?'}
        </p>
      </div>

      {plan.priorities.length > 0 ? (
        <ul className="space-y-2">
          {plan.priorities.slice(0, 5).map((p) => (
            <li key={p.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => savePlan({ ...plan, priorities: togglePriority(plan.priorities, p.id) })}
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${p.done ? 'border-transparent text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)]'}`}
                style={p.done ? { background: 'linear-gradient(120deg, var(--accent), var(--accent-2))' } : undefined}
                aria-label={p.done ? `Reopen "${p.text}"` : `Complete "${p.text}"`}
              >
                <Check size={12} strokeWidth={3} />
              </button>
              <span className={`text-sm font-medium leading-snug ${p.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{p.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm leading-relaxed text-plum-500">Choose two or three gentle priorities for the week. Less, but truer.</p>
      )}

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); addPriority(); }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="input input-sm flex-1"
          placeholder="Add a weekly priority…"
          aria-label="Add a weekly priority"
        />
        <Button type="submit" size="sm" disabled={!text.trim()} aria-label="Add priority"><Plus size={15} /></Button>
      </form>
    </div>
  );
}

/* ----------------------------- Overview widget ---------------------------- */

function OverviewWidget() {
  const { state } = usePlanner();
  const { dateKey: today } = useZonedNow();
  const overview = weeklyOverview(state, today, state.settings.timezone, state.settings.weekStartsOn);
  const series = taskCompletionSeries(state, today, state.settings.timezone, 7);
  const max = Math.max(1, ...series.map((d) => d.completed));

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">This week</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Progress overview</h2>
        </div>
        <Link to="/analytics" className="btn btn-ghost btn-sm">Analytics <ArrowRight size={13} /></Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {[
          { label: 'Tasks done', value: overview.tasksDone, hint: 'this week' },
          { label: 'Routine care', value: `${overview.routinePercent}%`, hint: `${overview.routineDone}/${overview.routineDue} kept` },
          { label: 'Study time', value: formatMinutes(overview.studyMinutes), hint: 'logged this week' },
          { label: 'Goal average', value: `${overview.avgGoal}%`, hint: `${overview.activeGoals} active` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-plum-50/80 px-3.5 py-3">
            <p className="stat-label">{stat.label}</p>
            <p className="mt-1 font-display text-2xl font-semibold leading-none text-ink">{stat.value}</p>
            <p className="mt-1 text-[11px] text-plum-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-plum-100/70 bg-white/60 px-4 py-3">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-plum-400">
          <span>Tasks completed · last 7 days</span>
          <span>{series.reduce((s, d) => s + d.completed, 0)} total</span>
        </div>
        <div className="flex h-16 items-end gap-1.5">
          {series.map((day) => (
            <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${day.label}: ${day.completed} completed`}>
              <div
                className="w-full rounded-t-lg transition-all duration-500"
                style={{
                  height: `${Math.max(day.completed ? 10 : 4, (day.completed / max) * 100)}%`,
                  background: day.completed ? 'linear-gradient(180deg, var(--accent-2), var(--accent))' : '#eadff0',
                }}
              />
              <span className="text-[9px] font-semibold uppercase text-plum-400">{day.label.split(' ')[1]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Surprise widget ---------------------------- */

function SurpriseWidget() {
  const { state, update } = usePlanner();
  const { openSurprise } = useUI();
  const { dateKey: today } = useZonedNow();
  const { surprise } = state.settings;
  const current = surprise.current;
  const category = getSurpriseCategories(surprise).find((c) => c.id === current?.categoryId);
  const isPeriodDraw = surprise.frequency === 'daily' || surprise.frequency === 'weekly';

  useEffect(() => {
    if (!isPeriodDraw) return;
    update((prev) => {
      if (prev.settings.surprise.frequency !== 'daily' && prev.settings.surprise.frequency !== 'weekly') return {};
      const { settings, drawn } = ensureSurprisePrompt(prev, today);
      return drawn ? { settings: { ...prev.settings, surprise: settings } } : {};
    });
  }, [today, surprise.frequency, isPeriodDraw, update]);

  return (
    <div className="card card-pad relative flex h-full flex-col overflow-hidden">
      <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[var(--accent-soft)]/80 blur-2xl" />
      <div className="relative mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">A little serendipity</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Surprise Drawer</h2>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><Sparkles size={19} /></span>
      </div>

      <div className="relative flex-1">
        {current ? (
          <div>
            <span className="chip chip-accent mb-3"><span aria-hidden="true">{category?.emoji ?? '✨'}</span> {category?.name ?? 'Surprise'}</span>
            <p className="font-display text-[22px] font-medium leading-snug text-[var(--theme-ink)]">“{current.text}”</p>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-plum-500">
            {surprise.frequency === 'off'
              ? 'Automatic prompts are off. You can still open the drawer whenever you want a nudge.'
              : 'Open the drawer for a curiosity prompt, tiny challenge or creative spark.'}
          </p>
        )}
      </div>

      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" onClick={openSurprise}><Sparkles size={14} /> {current ? 'Draw another' : 'Open drawer'}</Button>
        <Link to="/surprise" className="link text-xs">Customise <ArrowRight size={12} className="inline" /></Link>
      </div>
    </div>
  );
}

/* ------------------------------ Journal widget ---------------------------- */

function JournalWidget() {
  const { state, addItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [text, setText] = useState('');
  const latest = useMemo(
    () => [...state.journal].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0],
    [state.journal],
  );

  const save = () => {
    const clean = text.trim();
    if (!clean) return;
    const stamp = nowIso();
    addItem('journal', {
      id: makeId('jr'), date: today, title: 'A line for today', content: clean,
      type: 'note', tags: [], isPrivate: true, createdAt: stamp, updatedAt: stamp,
    });
    setText('');
    toast('A line saved to your journal');
  };

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">A quiet corner</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Journal nook</h2>
        </div>
        <Link to="/journal" className="btn btn-ghost btn-sm">Open journal <ArrowRight size={13} /></Link>
      </div>

      <div className="rounded-2xl border border-plum-100 bg-[#fffdfb]/90 p-3.5 paper-lines">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          className="w-full resize-none bg-transparent text-sm leading-8 text-ink outline-none placeholder:text-plum-400"
          placeholder="A line for today — a feeling, a win, a tiny thought…"
          aria-label="Quick journal line"
        />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-plum-400">Saved privately on this device.</span>
        <Button size="sm" onClick={save} disabled={!text.trim()}><PenLine size={14} /> Save line</Button>
      </div>

      <div className="mt-4 border-t border-plum-100/70 pt-3.5">
        {latest ? (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-plum-400">Last entry · {formatShortDate(latest.date)}</p>
            <p className="mt-1.5 font-display text-lg font-semibold text-ink">{latest.title || 'Untitled entry'}</p>
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-plum-500">{latest.content}</p>
            <div className="mt-2 flex items-center gap-2">
              {latest.mood && MOOD_MAP[latest.mood] && <span className="chip chip-soft">{MOOD_MAP[latest.mood].emoji} {MOOD_MAP[latest.mood].label}</span>}
              {latest.tags.slice(0, 2).map((tag) => <span key={tag} className="text-[11px] text-plum-400">#{tag}</span>)}
            </div>
          </div>
        ) : (
          <p className="text-sm text-plum-400">Your recent entry will rest here once you write one.</p>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Shortcuts widget --------------------------- */

const SHORTCUTS = [
  { to: '/daily', label: 'Plan today', icon: SunMedium, tint: 'from-amber-100 to-orange-50 text-amber-700' },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays, tint: 'from-sky-100 to-blue-50 text-sky-700' },
  { to: '/routines', label: 'Routines', icon: Repeat2, tint: 'from-emerald-100 to-teal-50 text-emerald-700' },
  { to: '/goals', label: 'Goals', icon: Trophy, tint: 'from-rose-100 to-pink-50 text-rose-600' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, tint: 'from-violet-100 to-purple-50 text-violet-700' },
  { to: '/learning', label: 'Learning Hub', icon: GraduationCap, tint: 'from-indigo-100 to-sky-50 text-indigo-700' },
  { to: '/atlas', label: 'Atlas', icon: Compass, tint: 'from-fuchsia-100 to-pink-50 text-fuchsia-700' },
  { to: '/journal', label: 'Journal', icon: NotebookPen, tint: 'from-rose-100 to-amber-50 text-rose-600' },
  { to: '/proof', label: 'Proof Log', icon: BadgeCheck, tint: 'from-teal-100 to-emerald-50 text-teal-700' },
  { to: '/reminders', label: 'Reminders', icon: BellRing, tint: 'from-orange-100 to-amber-50 text-orange-700' },
];

function ShortcutsWidget() {
  return (
    <div className="card card-pad">
      <div className="mb-4">
        <p className="eyebrow">Little doorways</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Shortcuts</h2>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
        {SHORTCUTS.map(({ to, label, icon: Icon, tint }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-center gap-3 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-3 transition hover:-translate-y-0.5 hover:border-plum-200 hover:bg-white hover:shadow-soft"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${tint}`}>
              <Icon size={17} strokeWidth={1.8} />
            </span>
            <span className="text-[13px] font-semibold leading-tight text-plum-700 group-hover:text-ink">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- Customizer ------------------------------- */

function CustomizeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = usePlanner();
  const prefs = state.settings.dashboard;
  const hidden = new Set(prefs.hidden);
  const ordered = prefs.order.map((id) => WIDGET_META.find((w) => w.id === id)!).filter(Boolean);

  const setPrefs = (order: WidgetId[], hiddenList: WidgetId[]) => {
    update((prev) => ({ settings: { ...prev.settings, dashboard: { order, hidden: hiddenList } } }));
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= prefs.order.length) return;
    const next = [...prefs.order];
    [next[index], next[target]] = [next[target], next[index]];
    setPrefs(next, prefs.hidden);
  };

  const toggleHidden = (id: WidgetId) => {
    const nextHidden = hidden.has(id) ? prefs.hidden.filter((x) => x !== id) : [...prefs.hidden, id];
    setPrefs(prefs.order, nextHidden);
  };

  const reset = () => setPrefs([...DEFAULT_WIDGET_ORDER], []);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Make this space yours"
      subtitle="Show, hide and reorder dashboard widgets. Your layout is remembered on this device and in cloud sync."
      size="md"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-2">
        {ordered.map((widget, index) => {
          const isHidden = hidden.has(widget.id);
          return (
            <div key={widget.id} className={`flex items-center gap-3 rounded-2xl border border-plum-100/80 px-3 py-2.5 ${isHidden ? 'bg-plum-50/60 opacity-70' : 'bg-white/80'}`}>
              <div className="flex flex-col">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="rounded p-0.5 text-plum-400 hover:bg-plum-100 hover:text-plum-700 disabled:opacity-25" aria-label={`Move ${widget.label} up`}>
                  <ArrowUp size={13} />
                </button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === ordered.length - 1} className="rounded p-0.5 text-plum-400 hover:bg-plum-100 hover:text-plum-700 disabled:opacity-25" aria-label={`Move ${widget.label} down`}>
                  <ArrowDown size={13} />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{widget.label}</p>
                <p className="truncate text-xs text-plum-500">{widget.description}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleHidden(widget.id)}
                className={`icon-btn h-9 w-9 ${isHidden ? 'bg-plum-100 text-plum-500' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}
                aria-label={isHidden ? `Show ${widget.label}` : `Hide ${widget.label}`}
                title={isHidden ? 'Hidden — click to show' : 'Visible — click to hide'}
              >
                {isHidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-plum-50 px-4 py-3">
        <p className="text-xs text-plum-500">Spotted a widget you miss? Restore the original arrangement.</p>
        <Button variant="ghost" size="sm" onClick={reset}><RotateCcw size={13} /> Reset layout</Button>
      </div>
    </Modal>
  );
}

/* --------------------------------- Widgets -------------------------------- */

const WIDGET_COMPONENTS: Record<WidgetId, () => JSX.Element> = {
  theme: ThemeWidget,
  priorities: PrioritiesWidget,
  events: EventsWidget,
  routines: RoutinesWidget,
  goals: GoalsWidget,
  weekly: WeeklyWidget,
  overview: OverviewWidget,
  surprise: SurpriseWidget,
  journal: JournalWidget,
  shortcuts: ShortcutsWidget,
};

const WIDGET_SPANS: Record<WidgetId, string> = {
  theme: 'col-span-12',
  priorities: 'col-span-12 lg:col-span-7',
  routines: 'col-span-12 lg:col-span-5',
  events: 'col-span-12 lg:col-span-5',
  goals: 'col-span-12 lg:col-span-7',
  weekly: 'col-span-12 lg:col-span-7',
  overview: 'col-span-12 lg:col-span-5',
  surprise: 'col-span-12 lg:col-span-6',
  journal: 'col-span-12 lg:col-span-6',
  shortcuts: 'col-span-12',
};

export default function Dashboard() {
  const { state, update } = usePlanner();
  const { dateKey } = useZonedNow();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const prefs = state.settings.dashboard;
  const hidden = new Set(prefs.hidden);
  const visible = prefs.order.filter((id) => !hidden.has(id));

  const restoreAll = () => {
    update((prev) => ({ settings: { ...prev.settings, dashboard: { order: [...DEFAULT_WIDGET_ORDER], hidden: [] } } }));
    setCustomizeOpen(false);
  };

  return (
    <div>
      <Hero />

      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-plum-400">Your dashboard · arranged your way</p>
        <Button variant="soft" size="sm" onClick={() => setCustomizeOpen(true)}>
          <Settings2 size={14} /> Customise
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="Your dashboard is a blank canvas"
          description="All widgets are currently hidden. Bring back the ones that make your day feel lighter."
          action={<Button onClick={restoreAll}><RotateCcw size={15} /> Restore default widgets</Button>}
        />
      ) : (
        <div className="grid grid-cols-12 grid-flow-row-dense gap-5">
          {visible.map((id) => {
            const Widget = WIDGET_COMPONENTS[id];
            return (
              <div key={id} className={WIDGET_SPANS[id]}>
                <Widget />
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex items-center justify-center gap-2 text-xs text-plum-400">
        <Sparkles size={13} className="text-[var(--accent)]" />
        Today is {formatLongDate(dateKey)} — a page that has never existed before.
      </div>

      <CustomizeModal open={customizeOpen} onClose={() => setCustomizeOpen(false)} />
    </div>
  );
}
