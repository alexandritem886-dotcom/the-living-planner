import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, FileText, Plus,
  Repeat2, Save, Star, Target, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  addMonthsToKey, daysInMonth, formatDateKey, formatMinutes, formatMonthYear, fromParts,
  getMonthGrid, isoToDateKeyInTimezone, keyParts, makeId, monthKey, WEEKDAYS_SHORT,
} from '../lib/dates';
import { getMonthlyPlan, togglePriority, upsertMonthlyPlan } from '../lib/planning';
import type { MonthlyPlan } from '../types';
import { Button, PageHeader, ProgressBar, SectionTitle, StatCard } from '../components/ui';

const RATING_LABELS = ['', 'Tender', 'Okay', 'Steady', 'Bright', 'Radiant'];

function isValidMonth(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}$/.test(value) && Number(value.slice(5, 7)) >= 1 && Number(value.slice(5, 7)) <= 12);
}

function clonePlan(plan: MonthlyPlan): MonthlyPlan {
  return { ...plan, objectives: plan.objectives.map((o) => ({ ...o })), reflection: { ...plan.reflection } };
}

export default function Monthly() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramMonth = searchParams.get('month');
  const month = isValidMonth(paramMonth) ? paramMonth : monthKey(today);
  const { year, month: monthNumber } = keyParts(`${month}-01`);
  const weekStartsOn = state.settings.weekStartsOn;
  const tz = state.settings.timezone;

  const [draft, setDraft] = useState<MonthlyPlan>(() => clonePlan(getMonthlyPlan(state, month)));
  const [newObjective, setNewObjective] = useState('');
  const [newObjectiveGoal, setNewObjectiveGoal] = useState('');
  const monthRef = useRef(month);

  useEffect(() => {
    if (monthRef.current !== month) {
      monthRef.current = month;
      setDraft(clonePlan(getMonthlyPlan(state, month)));
      setNewObjective('');
      setNewObjectiveGoal('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const setMonth = (next: string) => setSearchParams({ month: next }, { replace: true });
  const step = (dir: number) => setMonth(addMonthsToKey(`${month}-01`, dir).slice(0, 7));

  const commit = (next: MonthlyPlan) => {
    setDraft(next);
    update((prev) => ({ monthlyPlans: upsertMonthlyPlan(prev.monthlyPlans, { ...next, month }) }));
  };
  const patch = (partial: Partial<MonthlyPlan>) => commit({ ...draft, ...partial });
  const patchReflection = (partial: Partial<MonthlyPlan['reflection']>) => commit({ ...draft, reflection: { ...draft.reflection, ...partial } });

  const addObjective = () => {
    const text = newObjective.trim();
    if (!text) {
      toast('Write the objective first.', 'error');
      return;
    }
    commit({
      ...draft,
      objectives: [...draft.objectives, { id: makeId('obj'), text, done: false, goalId: newObjectiveGoal || undefined }],
    });
    setNewObjective('');
    setNewObjectiveGoal('');
  };

  const grid = useMemo(() => getMonthGrid(year, monthNumber - 1, weekStartsOn), [year, monthNumber, weekStartsOn]);
  const weekdayOrder = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);
  const eventsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of state.events) {
      if (e.date.startsWith(month)) map.set(e.date, (map.get(e.date) ?? 0) + 1);
    }
    return map;
  }, [state.events, month]);

  const stats = useMemo(() => ({
    events: state.events.filter((e) => e.date.startsWith(month)).length,
    tasksCompleted: state.tasks.filter((t) => t.completedAt && isoToDateKeyInTimezone(t.completedAt, tz).startsWith(month)).length,
    studyMinutes: state.studySessions.filter((s) => s.date.startsWith(month)).reduce((sum, s) => sum + s.minutes, 0),
    journalCount: state.journal.filter((j) => j.date.startsWith(month)).length,
  }), [state, month, tz]);

  const monthStart = `${month}-01`;
  const monthEnd = fromParts(year, monthNumber - 1, daysInMonth(year, monthNumber - 1));

  const goalsInView = useMemo(() => state.goals
    .filter((g) => {
      if (g.status === 'archived') return false;
      if (g.horizon === 'multi-year') {
        return (g.startDate || '0000-01-01') <= monthEnd && (g.targetDate || '9999-12-31') >= monthStart;
      }
      if (g.targetDate) return g.targetDate >= monthStart && g.targetDate <= monthEnd;
      return g.startDate >= monthStart && g.startDate <= monthEnd;
    })
    .sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999')),
  [state.goals, monthStart, monthEnd]);

  const activeGoals = state.goals.filter((g) => g.status === 'active' || g.status === 'paused');
  const goalTitle = (id?: string) => (id ? state.goals.find((g) => g.id === id)?.title : undefined);
  const objectivesDone = draft.objectives.filter((o) => o.done).length;
  const isCurrentMonth = month === monthKey(today);
  const thisMonthAnchor = today;

  return (
    <div>
      <PageHeader
        eyebrow={isCurrentMonth ? 'This month' : 'Monthly planning'}
        title="Monthly Planning"
        description="Zoom out to see the month’s shape: what you’re tending, what you’re aiming for, and how it felt looking back. Saved automatically."
        actions={<Button onClick={() => { commit(draft); toast('Monthly plan saved'); }}><Save size={15} /> Save month</Button>}
      />

      <div className="card mb-5 flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => step(-1)} className="icon-btn h-9 w-9" aria-label="Previous month"><ChevronLeft size={18} /></button>
          <Button variant="soft" size="sm" onClick={() => setMonth(monthKey(today))}>This month</Button>
          <button type="button" onClick={() => step(1)} className="icon-btn h-9 w-9" aria-label="Next month"><ChevronRight size={18} /></button>
          <div className="ml-1 min-w-0">
            <h2 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[28px]">{formatMonthYear(month)}</h2>
            <p className="text-xs font-medium text-plum-400">{daysInMonth(year, monthNumber - 1)} days · {isCurrentMonth ? 'you are here' : 'a different month'}</p>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => { if (isValidMonth(e.target.value)) setMonth(e.target.value); }}
            className="input input-sm ml-auto w-[152px] rounded-full"
            aria-label="Jump to month"
          />
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Tasks completed" value={stats.tasksCompleted} hint="This month" icon={<Check size={17} />} />
        <StatCard label="Study & practice" value={formatMinutes(stats.studyMinutes)} hint={`${state.studySessions.filter((s) => s.date.startsWith(month)).length} sessions logged`} icon={<Clock size={17} />} tone="lilac" />
        <StatCard label="Events & blocks" value={stats.events} hint="On the calendar" icon={<CalendarDays size={17} />} tone="green" />
        <StatCard label="Journal entries" value={stats.journalCount} hint="Thoughts captured" icon={<FileText size={17} />} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-3">
              <p className="eyebrow">Theme of the month</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Intention for {formatMonthYear(month)}</h2>
            </div>
            <textarea
              value={draft.intention}
              onChange={(e) => patch({ intention: e.target.value })}
              rows={3}
              placeholder="What would you like this month to be about? A word, a feeling, a way of living…"
              className="input resize-none font-display text-xl leading-relaxed"
            />
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Milestones for the month</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Objectives</h2>
              </div>
              {draft.objectives.length > 0 && <span className="chip chip-accent">{objectivesDone}/{draft.objectives.length} done</span>}
            </div>
            {draft.objectives.length === 0 ? (
              <p className="mb-4 rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                What are two or three outcomes that would make this month feel complete? Keep them kind and specific.
              </p>
            ) : (
              <ul className="mb-4 space-y-2">
                {draft.objectives.map((o) => (
                  <li key={o.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => commit({ ...draft, objectives: togglePriority(draft.objectives, o.id) })}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${o.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={o.done ? `Reopen objective ${o.text}` : `Complete objective ${o.text}`}
                    >
                      <Check size={12} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-snug ${o.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{o.text}</p>
                      {goalTitle(o.goalId) && (
                        <Link to={`/goals?open=${o.goalId}`} className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-plum-500 hover:text-[var(--accent)]">
                          <Target size={11} /> {goalTitle(o.goalId)}
                        </Link>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => commit({ ...draft, objectives: draft.objectives.filter((item) => item.id !== o.id) })}
                      className="rounded-full p-1 text-plum-300 transition hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove objective ${o.text}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-2 rounded-2xl bg-plum-50/70 p-3 sm:flex-row sm:items-center">
              <input
                value={newObjective}
                onChange={(e) => setNewObjective(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addObjective(); } }}
                placeholder="Add an objective for the month…"
                className="input input-sm flex-1"
                aria-label="New monthly objective"
              />
              <select value={newObjectiveGoal} onChange={(e) => setNewObjectiveGoal(e.target.value)} className="input input-sm sm:w-[165px]" aria-label="Link objective to a goal (optional)">
                <option value="">Link a goal (optional)</option>
                {activeGoals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
              <Button size="sm" onClick={addObjective}><Plus size={14} /> Add</Button>
            </div>
          </section>

          <section className="card card-pad">
            <SectionTitle title="Monthly reflection" subtitle="Look back gently — what grew, what drained, what surprised you." />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="label">Wins &amp; highlights</span>
                <textarea value={draft.reflection.wins} onChange={(e) => patchReflection({ wins: e.target.value })} rows={4} className="input resize-none leading-relaxed" placeholder="Moments worth remembering…" />
              </label>
              <label className="block">
                <span className="label">Challenges</span>
                <textarea value={draft.reflection.challenges} onChange={(e) => patchReflection({ challenges: e.target.value })} rows={4} className="input resize-none leading-relaxed" placeholder="What was hard? What support would help?" />
              </label>
              <label className="block">
                <span className="label">Lessons</span>
                <textarea value={draft.reflection.lessons} onChange={(e) => patchReflection({ lessons: e.target.value })} rows={4} className="input resize-none leading-relaxed" placeholder="What will you carry forward?" />
              </label>
            </div>
            <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-plum-50/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-plum-600">How did this month feel overall?</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patchReflection({ rating: draft.reflection.rating === n ? 0 : n })}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${n <= draft.reflection.rating ? 'border-transparent bg-[var(--accent)] text-white shadow-sm' : 'border-plum-200 bg-white/80 text-plum-300 hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={`Rate this month ${n} of 5${RATING_LABELS[n] ? ` — ${RATING_LABELS[n]}` : ''}`}
                      aria-pressed={n <= draft.reflection.rating}
                    >
                      <Star size={15} fill={n <= draft.reflection.rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  {draft.reflection.rating > 0 && <span className="ml-1 font-hand text-xl text-[var(--accent)]">{RATING_LABELS[draft.reflection.rating]}</span>}
                </div>
              </div>
              <Button onClick={() => { commit(draft); toast('Monthly plan and reflection saved'); }}><Save size={15} /> Save month plan</Button>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">The whole month</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Month map</h2>
              </div>
              <Link to="/calendar" className="link inline-flex items-center gap-1 text-xs">Full calendar <ArrowRight size={12} /></Link>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {weekdayOrder.map((wd) => (
                <div key={wd} className="pb-1 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-plum-400">{WEEKDAYS_SHORT[wd].slice(0, 1)}</div>
              ))}
              {grid.map((dateKey) => {
                const inMonth = dateKey.startsWith(month);
                const count = eventsByDay.get(dateKey) ?? 0;
                const isToday = dateKey === today;
                return (
                  <Link
                    key={dateKey}
                    to={`/daily?date=${dateKey}`}
                    className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition ${
                      !inMonth
                        ? 'text-plum-200'
                        : isToday
                          ? 'bg-[var(--accent)] text-white shadow-sm'
                          : 'text-plum-700 hover:bg-[var(--accent-2-soft)]'
                    }`}
                    title={inMonth ? `${formatDateKey(dateKey, { weekday: 'long', month: 'long', day: 'numeric' })}${count ? ` · ${count} event${count > 1 ? 's' : ''}` : ''}` : undefined}
                    aria-label={`Open ${formatDateKey(dateKey)} in Daily Planner`}
                  >
                    <span>{keyParts(dateKey).day}</span>
                    <span className="flex h-1.5 items-center gap-0.5">
                      {inMonth && Array.from({ length: Math.min(count, 3) }).map((_, i) => (
                        <span key={i} className={`h-1 w-1 rounded-full ${isToday ? 'bg-white' : 'bg-[var(--accent)]'}`} />
                      ))}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-plum-400">Dots mark days with events or time blocks. Tap any day to open it in your Daily Planner.</p>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Longer arcs</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Goals touching this month</h2>
              </div>
              <Link to="/goals" className="link inline-flex items-center gap-1 text-xs">All goals <ArrowRight size={12} /></Link>
            </div>
            {goalsInView.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                No goals fall in or span this month yet. Yearly and multi-year goals appear here automatically when their dates overlap this month.
              </p>
            ) : (
              <ul className="space-y-3">
                {goalsInView.map((g) => (
                  <li key={g.id}>
                    <Link to={`/goals?open=${g.id}`} className="block rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3 transition hover:-translate-y-0.5 hover:shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold leading-snug text-ink">{g.title}</p>
                        <span className="shrink-0 font-display text-lg font-semibold text-ink">{g.progress}%</span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-plum-400">
                        {g.category} · {g.horizon === 'multi-year' ? 'Multi-year goal' : g.horizon === 'yearly' ? 'Yearly goal' : 'Short-term goal'}
                        {g.targetDate ? ` · target ${formatDateKey(g.targetDate, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                      </p>
                      <div className="mt-2"><ProgressBar value={g.progress} color={g.color} /></div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="hero-panel relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft">
            <div className="relative">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)]"><Repeat2 size={18} /></span>
              <h3 className="mt-3 font-display text-2xl font-semibold text-[var(--theme-ink)]">Plans bend. That’s healthy.</h3>
              <p className="mt-2 text-sm leading-relaxed text-plum-600">
                If an objective no longer fits the month, remove it, move it to next month, or let it rest as a goal for later. A plan is a compass, not a contract.
              </p>
              <Link to={`/weekly?date=${thisMonthAnchor}`} className="btn btn-soft btn-sm mt-4">Plan this week <ArrowRight size={13} /></Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
