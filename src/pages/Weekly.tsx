import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Plus, Repeat2,
  Save, Star, Target, Trash2, Trophy,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  addDays, formatDateKey, formatMediumDate, formatMinutes, formatShortDate, isValidDateKey,
  isoToDateKeyInTimezone, keyParts, makeId, weekDates, weekStartKey, WEEKDAYS_SHORT, weekdayIndex,
} from '../lib/dates';
import { getWeeklyPlan, togglePriority, upsertWeeklyPlan } from '../lib/planning';
import { getRoutineOccurrence } from '../lib/routines';
import type { WeeklyPlan } from '../types';
import { Button, EmptyState, PageHeader, ProgressBar, SectionTitle, StatCard } from '../components/ui';

const RATING_LABELS = ['', 'Tender', 'Okay', 'Steady', 'Bright', 'Radiant'];

function clonePlan(plan: WeeklyPlan): WeeklyPlan {
  return { ...plan, priorities: plan.priorities.map((p) => ({ ...p })), review: { ...plan.review } };
}

export default function Weekly() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramDate = searchParams.get('date');
  const anchor = paramDate && isValidDateKey(paramDate) ? paramDate : today;
  const weekStartsOn = state.settings.weekStartsOn;
  const weekStart = weekStartKey(anchor, weekStartsOn);
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const weekEnd = dates[6];
  const weekNumberYear = keyParts(weekStart).year;

  const [draft, setDraft] = useState<WeeklyPlan>(() => clonePlan(getWeeklyPlan(state, weekStart)));
  const [newPriority, setNewPriority] = useState('');
  const [newPriorityGoal, setNewPriorityGoal] = useState('');
  const weekRef = useRef(weekStart);

  useEffect(() => {
    if (weekRef.current !== weekStart) {
      weekRef.current = weekStart;
      setDraft(clonePlan(getWeeklyPlan(state, weekStart)));
      setNewPriority('');
      setNewPriorityGoal('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart]);

  const setAnchor = (dateKey: string) => setSearchParams({ date: dateKey }, { replace: true });

  const commit = (next: WeeklyPlan) => {
    setDraft(next);
    update((prev) => ({ weeklyPlans: upsertWeeklyPlan(prev.weeklyPlans, { ...next, weekStart }) }));
  };
  const patch = (partial: Partial<WeeklyPlan>) => commit({ ...draft, ...partial });
  const patchReview = (partial: Partial<WeeklyPlan['review']>) => commit({ ...draft, review: { ...draft.review, ...partial } });

  const addPriority = () => {
    const text = newPriority.trim();
    if (!text) {
      toast('Write what you want to focus on first.', 'error');
      return;
    }
    commit({
      ...draft,
      priorities: [...draft.priorities, { id: makeId('pri'), text, done: false, goalId: newPriorityGoal || undefined }],
    });
    setNewPriority('');
    setNewPriorityGoal('');
  };

  const weekSet = useMemo(() => new Set(dates), [dates]);
  const tz = state.settings.timezone;

  const stats = useMemo(() => {
    const tasksDone = state.tasks.filter((t) => t.completedAt && weekSet.has(isoToDateKeyInTimezone(t.completedAt, tz))).length;
    const routineDone = state.routineLogs.filter((l) => l.status === 'done' && weekSet.has(l.date)).length;
    const studyMinutes = state.studySessions.filter((s) => weekSet.has(s.date)).reduce((sum, s) => sum + s.minutes, 0);
    const eventCount = state.events.filter((e) => weekSet.has(e.date)).length;
    const journalCount = state.journal.filter((j) => weekSet.has(j.date)).length;
    return { tasksDone, routineDone, studyMinutes, eventCount, journalCount };
  }, [state, weekSet, tz]);

  const activeGoals = state.goals.filter((g) => g.status === 'active' || g.status === 'paused');
  const goalTitle = (id?: string) => (id ? state.goals.find((g) => g.id === id)?.title : undefined);

  const daySummary = (dateKey: string) => {
    const events = state.events.filter((e) => e.date === dateKey).length;
    const tasksDue = state.tasks.filter((t) => t.dueDate === dateKey && !t.done).length;
    const routines = state.routines
      .filter((r) => !r.archived)
      .map((r) => getRoutineOccurrence(r, dateKey, state.routineLogs, state.routineReschedules))
      .filter((o) => o.scheduled && o.status !== 'rescheduled');
    const routinesDone = routines.filter((o) => o.status === 'done').length;
    return { events, tasksDue, routinesTotal: routines.length, routinesDone };
  };

  const prioritiesDone = draft.priorities.filter((p) => p.done).length;
  const isCurrentWeek = weekStart === weekStartKey(today, weekStartsOn);
  const spanLabel = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}, ${weekNumberYear}`;

  return (
    <div>
      <PageHeader
        eyebrow={isCurrentWeek ? 'This week' : 'Weekly focus'}
        title="Weekly Focus"
        description="A soft plan for the week: one intention, a few priorities, and a gentle review at the end. Saved automatically as you type."
        actions={(
          <Button onClick={() => { commit(draft); toast('Week plan saved'); }}><Save size={15} /> Save week</Button>
        )}
      />

      <div className="card mb-5 flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAnchor(addDays(weekStart, -7))} className="icon-btn h-9 w-9" aria-label="Previous week"><ChevronLeft size={18} /></button>
          <Button variant="soft" size="sm" onClick={() => setAnchor(today)}>This week</Button>
          <button type="button" onClick={() => setAnchor(addDays(weekStart, 7))} className="icon-btn h-9 w-9" aria-label="Next week"><ChevronRight size={18} /></button>
          <div className="ml-1 min-w-0">
            <h2 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[28px]">{spanLabel}</h2>
            <p className="text-xs font-medium text-plum-400">{isCurrentWeek ? 'You are here' : 'A different week — plans are kept per week'}</p>
          </div>
          <input
            type="date"
            value={anchor}
            onChange={(e) => { if (e.target.value && isValidDateKey(e.target.value)) setAnchor(e.target.value); }}
            className="input input-sm ml-auto w-[148px] rounded-full"
            aria-label="Jump to a week containing this date"
          />
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Tasks completed" value={stats.tasksDone} hint="During this week" icon={<Check size={17} />} />
        <StatCard label="Routine moments" value={stats.routineDone} hint="Done, skipped or moved — all count" icon={<Repeat2 size={17} />} tone="lilac" />
        <StatCard label="Study & practice" value={formatMinutes(stats.studyMinutes)} hint={`${state.studySessions.filter((s) => weekSet.has(s.date)).length} session${state.studySessions.filter((s) => weekSet.has(s.date)).length === 1 ? '' : 's'} logged`} icon={<Clock size={17} />} tone="green" />
        <StatCard label="On the calendar" value={stats.eventCount} hint={`${stats.journalCount} journal entr${stats.journalCount === 1 ? 'y' : 'ies'} written`} icon={<CalendarDays size={17} />} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-3">
              <p className="eyebrow">North star</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Intention for the week</h2>
            </div>
            <textarea
              value={draft.intention}
              onChange={(e) => patch({ intention: e.target.value })}
              rows={3}
              placeholder="What feeling or focus would make this week feel well spent?"
              className="input resize-none font-display text-xl leading-relaxed"
            />
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">What matters most</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Weekly priorities</h2>
              </div>
              {draft.priorities.length > 0 && <span className="chip chip-accent">{prioritiesDone}/{draft.priorities.length} done</span>}
            </div>

            {draft.priorities.length === 0 ? (
              <p className="mb-4 rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                Choose three to five things that would make the week feel good. Leave room for life to surprise you.
              </p>
            ) : (
              <ul className="mb-4 space-y-2">
                {draft.priorities.map((p) => (
                  <li key={p.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => commit({ ...draft, priorities: togglePriority(draft.priorities, p.id) })}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${p.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={p.done ? `Reopen priority ${p.text}` : `Complete priority ${p.text}`}
                    >
                      <Check size={12} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-snug ${p.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{p.text}</p>
                      {goalTitle(p.goalId) && (
                        <Link to={`/goals?open=${p.goalId}`} className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-plum-500 hover:text-[var(--accent)]">
                          <Target size={11} /> {goalTitle(p.goalId)}
                        </Link>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => commit({ ...draft, priorities: draft.priorities.filter((item) => item.id !== p.id) })}
                      className="rounded-full p-1 text-plum-300 transition hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove priority ${p.text}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-col gap-2 rounded-2xl bg-plum-50/70 p-3 sm:flex-row sm:items-center">
              <input
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPriority(); } }}
                placeholder="Add a priority for the week…"
                className="input input-sm flex-1"
                aria-label="New weekly priority"
              />
              <select value={newPriorityGoal} onChange={(e) => setNewPriorityGoal(e.target.value)} className="input input-sm sm:w-[170px]" aria-label="Link priority to a goal (optional)">
                <option value="">Link a goal (optional)</option>
                {activeGoals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
              <Button size="sm" onClick={addPriority}><Plus size={14} /> Add</Button>
            </div>
          </section>

          <section className="card card-pad">
            <SectionTitle title="Weekly review" subtitle="A warm look back — no judgement, just noticing." />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Wins, however small</span>
                <textarea value={draft.review.wins} onChange={(e) => patchReview({ wins: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What went well? What are you proud of?" />
              </label>
              <label className="block">
                <span className="label">Challenges</span>
                <textarea value={draft.review.challenges} onChange={(e) => patchReview({ challenges: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What felt heavy or got in the way?" />
              </label>
              <label className="block">
                <span className="label">Lessons &amp; little discoveries</span>
                <textarea value={draft.review.lessons} onChange={(e) => patchReview({ lessons: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What did you learn about yourself or your rhythm?" />
              </label>
              <label className="block">
                <span className="label">Something to carry into next week</span>
                <textarea value={draft.review.nextWeek} onChange={(e) => patchReview({ nextWeek: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="One gentle change, experiment or intention…" />
              </label>
            </div>
            <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-plum-50/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-plum-600">How did this week feel overall?</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patchReview({ rating: draft.review.rating === n ? 0 : n })}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${n <= draft.review.rating ? 'border-transparent bg-[var(--accent)] text-white shadow-sm' : 'border-plum-200 bg-white/80 text-plum-300 hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={`Rate this week ${n} of 5${RATING_LABELS[n] ? ` — ${RATING_LABELS[n]}` : ''}`}
                      aria-pressed={n <= draft.review.rating}
                    >
                      <Star size={15} fill={n <= draft.review.rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  {draft.review.rating > 0 && <span className="ml-1 font-hand text-xl text-[var(--accent)]">{RATING_LABELS[draft.review.rating]}</span>}
                </div>
              </div>
              <Button onClick={() => { commit(draft); toast('Week plan and review saved'); }}><Save size={15} /> Save week plan</Button>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Day by day</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">The week at a glance</h2>
              </div>
              <Link to="/calendar" className="link inline-flex items-center gap-1 text-xs">Calendar <ArrowRight size={12} /></Link>
            </div>
            <div className="space-y-2">
              {dates.map((dateKey) => {
                const summary = daySummary(dateKey);
                const isToday = dateKey === today;
                return (
                  <Link
                    key={dateKey}
                    to={`/daily?date=${dateKey}`}
                    className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition hover:-translate-y-0.5 hover:shadow-sm ${
                      isToday ? 'border-transparent bg-gradient-to-r from-[var(--accent-soft)] to-[var(--accent-2-soft)]' : 'border-plum-100/70 bg-white/65'
                    }`}
                  >
                    <div className="w-12 shrink-0 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400">{WEEKDAYS_SHORT[weekdayIndex(dateKey)]}</p>
                      <p className={`font-display text-2xl font-semibold leading-tight ${isToday ? 'text-[var(--accent)]' : 'text-ink'}`}>{keyParts(dateKey).day}</p>
                      <p className="text-[10px] font-medium text-plum-400">{formatDateKey(dateKey, { month: 'short' })}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-plum-600">
                        <span className="inline-flex items-center gap-1"><CalendarDays size={12} className="text-[var(--accent)]" /> {summary.events} event{summary.events === 1 ? '' : 's'}</span>
                        <span className="inline-flex items-center gap-1"><Check size={12} className="text-[var(--accent)]" /> {summary.tasksDue} task{summary.tasksDue === 1 ? '' : 's'} due</span>
                        <span className="inline-flex items-center gap-1"><Repeat2 size={12} className="text-[var(--accent)]" /> {summary.routinesTotal ? `${summary.routinesDone}/${summary.routinesTotal} routines` : 'no routines'}</span>
                      </div>
                      <div className="mt-2">
                        <ProgressBar value={summary.routinesTotal ? (summary.routinesDone / summary.routinesTotal) * 100 : 0} />
                      </div>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-plum-300" />
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="hero-panel relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft">
            <div className="relative">
              <p className="eyebrow">A little perspective</p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--theme-ink)]">Weeks are seasons, not scoreboards</h3>
              <p className="mt-2 text-sm leading-relaxed text-plum-600">
                A quieter week is still a week lived. Use the review to notice what nourished you and what drained you — then shape next week around more of the first.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/journal" className="btn btn-soft btn-sm">Open Journal <ArrowRight size={13} /></Link>
                <Link to="/proof" className="btn btn-ghost btn-sm"><Trophy size={14} /> Log a win</Link>
              </div>
            </div>
          </section>

          {draft.priorities.length === 0 && state.weeklyPlans.length === 0 && (
            <div className="card">
              <EmptyState
                icon={Star}
                title="Your first weekly plan starts gently"
                description="No pressure to fill everything in. Even a single sentence of intention is enough to begin."
                compact
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
