import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, Award, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Compass,
  FileText, Plus, Save, Sparkles, Star, Target, Trash2, X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  formatDateKey, formatMinutes, isLeapYear, isoToDateKeyInTimezone, keyParts, makeId,
} from '../lib/dates';
import { getYearlyPlan, goalsForYear, upsertYearlyPlan } from '../lib/planning';
import { GOAL_HORIZON_META } from '../data/constants';
import type { YearlyPlan } from '../types';
import { Button, EmptyState, PageHeader, ProgressBar, SectionTitle, StatCard } from '../components/ui';

const RATING_LABELS = ['', 'Tender', 'Okay', 'Steady', 'Bright', 'Radiant'];

function clonePlan(plan: YearlyPlan): YearlyPlan {
  return {
    ...plan,
    themeWords: [...plan.themeWords],
    focusAreas: plan.focusAreas.map((f) => ({ ...f })),
    review: { ...plan.review },
  };
}

export default function Yearly() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentYear = keyParts(today).year;
  const yearParam = Number(searchParams.get('year'));
  const year = Number.isInteger(yearParam) && yearParam >= 1900 && yearParam <= 2300 ? yearParam : currentYear;
  const tz = state.settings.timezone;
  const yearPrefix = `${year}-`;

  const [draft, setDraft] = useState<YearlyPlan>(() => clonePlan(getYearlyPlan(state, year)));
  const [newWord, setNewWord] = useState('');
  const [newArea, setNewArea] = useState('');
  const yearRef = useRef(year);

  useEffect(() => {
    if (yearRef.current !== year) {
      yearRef.current = year;
      setDraft(clonePlan(getYearlyPlan(state, year)));
      setNewWord('');
      setNewArea('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  const setYear = (next: number) => setSearchParams({ year: String(next) }, { replace: true });
  const step = (dir: number) => setYear(year + dir);

  const commit = (next: YearlyPlan) => {
    setDraft(next);
    update((prev) => ({ yearlyPlans: upsertYearlyPlan(prev.yearlyPlans, { ...next, year }) }));
  };
  const patch = (partial: Partial<YearlyPlan>) => commit({ ...draft, ...partial });
  const patchReview = (partial: Partial<YearlyPlan['review']>) => commit({ ...draft, review: { ...draft.review, ...partial } });

  const addThemeWord = () => {
    const word = newWord.trim();
    if (!word) return;
    if (draft.themeWords.some((w) => w.toLowerCase() === word.toLowerCase())) {
      toast('That word is already part of your year.', 'info');
      setNewWord('');
      return;
    }
    commit({ ...draft, themeWords: [...draft.themeWords, word] });
    setNewWord('');
  };

  const addFocusArea = () => {
    const title = newArea.trim();
    if (!title) {
      toast('Name the area you want to tend first.', 'error');
      return;
    }
    commit({ ...draft, focusAreas: [...draft.focusAreas, { id: makeId('focus'), title, note: '', progress: 0 }] });
    setNewArea('');
  };

  const updateFocusArea = (id: string, changes: Partial<YearlyPlan['focusAreas'][number]>) => {
    commit({ ...draft, focusAreas: draft.focusAreas.map((f) => (f.id === id ? { ...f, ...changes } : f)) });
  };

  const yearGoals = useMemo(() => goalsForYear(state.goals, year), [state.goals, year]);

  const stats = useMemo(() => {
    const goalsCompleted = state.goals.filter((g) => g.completedAt && isoToDateKeyInTimezone(g.completedAt, tz).startsWith(yearPrefix)).length;
    const tasksCompleted = state.tasks.filter((t) => t.completedAt && isoToDateKeyInTimezone(t.completedAt, tz).startsWith(yearPrefix)).length;
    const studyMinutes = state.studySessions.filter((s) => s.date.startsWith(yearPrefix)).reduce((sum, s) => sum + s.minutes, 0);
    const events = state.events.filter((e) => e.date.startsWith(yearPrefix)).length;
    const proofEntries = state.proof.filter((p) => p.date.startsWith(yearPrefix)).length;
    const journalEntries = state.journal.filter((j) => j.date.startsWith(yearPrefix)).length;
    const milestonesReached = state.milestones.filter((m) => m.completedAt && isoToDateKeyInTimezone(m.completedAt, tz).startsWith(yearPrefix)).length;
    return { goalsCompleted, tasksCompleted, studyMinutes, events, proofEntries, journalEntries, milestonesReached, days: isLeapYear(year) ? 366 : 365 };
  }, [state, yearPrefix, tz, year]);

  const isCurrentYear = year === currentYear;
  const nextYear = year + 1;

  return (
    <div>
      <PageHeader
        eyebrow={isCurrentYear ? 'This year' : 'Yearly planning'}
        title="Yearly Planning"
        description="A wide-angle view of the year: your vision, theme words, focus areas and the goals that travel with you across calendar years."
        actions={<Button onClick={() => { commit(draft); toast('Yearly plan saved'); }}><Save size={15} /> Save year</Button>}
      />

      <div className="card mb-5 flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => step(-1)} className="icon-btn h-9 w-9" aria-label="Previous year"><ChevronLeft size={18} /></button>
          <Button variant="soft" size="sm" onClick={() => setYear(currentYear)}>This year</Button>
          <button type="button" onClick={() => step(1)} className="icon-btn h-9 w-9" aria-label="Next year"><ChevronRight size={18} /></button>
          <div className="ml-1 min-w-0">
            <h2 className="font-display text-[32px] font-semibold leading-none text-ink sm:text-[36px]">{year}</h2>
            <p className="mt-1 text-xs font-medium text-plum-400">
              {isCurrentYear ? 'You are here' : year < currentYear ? 'A year in your history' : 'A year still ahead'} · {isLeapYear(year) ? 'leap year, 366 days' : '365 days'}
            </p>
          </div>
          <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-plum-500">
            Jump to
            <input
              key={year}
              type="number"
              min={1900}
              max={2300}
              defaultValue={year}
              onBlur={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 1900 && v <= 2300) { if (v !== year) setYear(v); } else { e.target.value = String(year); }
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              className="input input-sm w-[104px] rounded-full"
              aria-label="Jump to year"
            />
          </label>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Goals in view" value={yearGoals.length} hint={`${stats.goalsCompleted} completed in ${year}`} icon={<Target size={17} />} />
        <StatCard label="Tasks completed" value={stats.tasksCompleted} hint={`${stats.milestonesReached} milestone${stats.milestonesReached === 1 ? '' : 's'} reached`} icon={<Check size={17} />} tone="lilac" />
        <StatCard label="Study & practice" value={formatMinutes(stats.studyMinutes)} hint="Across the whole year" icon={<Clock size={17} />} tone="green" />
        <StatCard label="Proof & memories" value={stats.proofEntries} hint={`${stats.journalEntries} journal entr${stats.journalEntries === 1 ? 'y' : 'ies'} · ${stats.events} events`} icon={<Award size={17} />} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-5">
          <section className="hero-panel relative overflow-hidden rounded-[30px] border border-white/80 p-6 shadow-soft">
            <div className="relative">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)]"><Compass size={18} /></span>
                <div>
                  <p className="eyebrow">Vision for {year}</p>
                  <h2 className="font-display text-2xl font-semibold leading-tight text-[var(--theme-ink)]">Imagine it is the last day of {year}</h2>
                </div>
              </div>
              <textarea
                value={draft.vision}
                onChange={(e) => patch({ vision: e.target.value })}
                rows={5}
                placeholder="What has grown? How does life feel? What are you quietly proud of? Write it as if it has already happened…"
                className="input resize-none bg-white/75 font-display text-xl leading-relaxed"
              />
              {draft.themeWords.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {draft.themeWords.map((word) => (
                    <span key={word} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1.5 font-hand text-xl leading-none text-[var(--theme-ink)] shadow-sm">
                      {word}
                      <button
                        type="button"
                        onClick={() => commit({ ...draft, themeWords: draft.themeWords.filter((w) => w !== word) })}
                        className="rounded-full p-0.5 text-plum-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove theme word ${word}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-3">
              <p className="eyebrow">Three little words</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Theme words for the year</h2>
              <p className="mt-1 text-sm text-plum-500">Choose a few words to guide decisions through {year} — like “gentle”, “brave”, “rooted”, “curious”.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addThemeWord(); } }}
                placeholder="Add a word or short phrase…"
                className="input input-sm flex-1"
                aria-label="New theme word"
                maxLength={40}
              />
              <Button size="sm" variant="soft" onClick={addThemeWord}><Plus size={14} /> Add word</Button>
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Where your energy goes</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Focus areas</h2>
              </div>
              {draft.focusAreas.length > 0 && (
                <span className="chip chip-accent">
                  {Math.round(draft.focusAreas.reduce((sum, f) => sum + f.progress, 0) / draft.focusAreas.length)}% average
                </span>
              )}
            </div>

            {draft.focusAreas.length === 0 ? (
              <p className="mb-4 rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                Think of four to six areas of life you want to tend this year — e.g. University, French, Health, Public Speaking. You can note what matters in each and nudge a rough progress slider along as the year unfolds.
              </p>
            ) : (
              <div className="mb-4 space-y-3">
                {draft.focusAreas.map((area, index) => (
                  <div key={area.id} className="rounded-2xl border border-plum-100/80 bg-white/70 p-4">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-display text-sm font-bold text-[var(--accent)]">{index + 1}</span>
                      <input
                        value={area.title}
                        onChange={(e) => updateFocusArea(area.id, { title: e.target.value })}
                        className="input input-sm flex-1 font-semibold"
                        aria-label="Focus area title"
                        placeholder="Focus area name"
                      />
                      <button
                        type="button"
                        onClick={() => commit({ ...draft, focusAreas: draft.focusAreas.filter((f) => f.id !== area.id) })}
                        className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove focus area ${area.title || 'untitled'}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <textarea
                      value={area.note}
                      onChange={(e) => updateFocusArea(area.id, { note: e.target.value })}
                      rows={2}
                      placeholder="What does tending this look like this year?"
                      className="input mt-2.5 resize-none text-sm leading-relaxed"
                      aria-label={`Notes for ${area.title || 'focus area'}`}
                    />
                    <div className="mt-3 flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={area.progress}
                        onChange={(e) => updateFocusArea(area.id, { progress: Number(e.target.value) })}
                        className="h-2 flex-1 cursor-pointer"
                        aria-label={`Progress for ${area.title || 'focus area'}`}
                      />
                      <span className="w-12 text-right font-display text-xl font-semibold text-ink">{area.progress}%</span>
                    </div>
                    <div className="mt-2"><ProgressBar value={area.progress} /></div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 rounded-2xl bg-plum-50/70 p-3 sm:flex-row sm:items-center">
              <input
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addFocusArea(); } }}
                placeholder="Add a focus area, e.g. Mandarin, Wellbeing, Community…"
                className="input input-sm flex-1"
                aria-label="New focus area"
                maxLength={80}
              />
              <Button size="sm" onClick={addFocusArea}><Plus size={14} /> Add focus area</Button>
            </div>
          </section>

          <section className="card card-pad">
            <SectionTitle title={`Looking back on ${year}`} subtitle="Return at the end of the year, or anytime you want to notice how far you’ve come." />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Wins &amp; memories</span>
                <textarea value={draft.review.wins} onChange={(e) => patchReview({ wins: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What are you glad happened?" />
              </label>
              <label className="block">
                <span className="label">Challenges &amp; growth edges</span>
                <textarea value={draft.review.challenges} onChange={(e) => patchReview({ challenges: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What was hard, and what did it teach you?" />
              </label>
              <label className="block">
                <span className="label">Lessons from the year</span>
                <textarea value={draft.review.lessons} onChange={(e) => patchReview({ lessons: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What do you want to remember?" />
              </label>
              <label className="block">
                <span className="label">A note to {nextYear}’s self</span>
                <textarea value={draft.review.nextWeek} onChange={(e) => patchReview({ nextWeek: e.target.value })} rows={3} className="input resize-none leading-relaxed" placeholder="What are you carrying forward?" />
              </label>
            </div>
            <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-plum-50/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-plum-600">How did {year} feel overall?</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patchReview({ rating: draft.review.rating === n ? 0 : n })}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${n <= draft.review.rating ? 'border-transparent bg-[var(--accent)] text-white shadow-sm' : 'border-plum-200 bg-white/80 text-plum-300 hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={`Rate ${year} ${n} of 5${RATING_LABELS[n] ? ` — ${RATING_LABELS[n]}` : ''}`}
                      aria-pressed={n <= draft.review.rating}
                    >
                      <Star size={15} fill={n <= draft.review.rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  {draft.review.rating > 0 && <span className="ml-1 font-hand text-xl text-[var(--accent)]">{RATING_LABELS[draft.review.rating]}</span>}
                </div>
              </div>
              <Button onClick={() => { commit(draft); toast('Yearly plan and review saved'); }}><Save size={15} /> Save year plan</Button>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="card card-pad">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Carried across the calendar</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Goals in {year}</h2>
              </div>
              <Link to="/goals" className="link inline-flex items-center gap-1 text-xs">Manage goals <ArrowRight size={12} /></Link>
            </div>
            {yearGoals.length === 0 ? (
              <EmptyState
                icon={Target}
                title={`No goals touch ${year} yet`}
                description="Yearly goals with a target date in this year, short-term goals started this year, and multi-year goals that span it will appear here automatically."
                action={<Link to="/goals?new=1" className="btn btn-soft btn-sm"><Plus size={14} /> Create a goal</Link>}
                compact
              />
            ) : (
              <ul className="space-y-3">
                {yearGoals.map((g) => (
                  <li key={g.id}>
                    <Link to={`/goals?open=${g.id}`} className="block rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3 transition hover:-translate-y-0.5 hover:shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-snug text-ink">{g.title}</p>
                          <p className="mt-0.5 text-[11px] font-medium text-plum-400">
                            {g.category} · {GOAL_HORIZON_META[g.horizon]}
                            {g.status === 'completed' ? ' · completed' : g.status === 'paused' ? ' · resting' : ''}
                            {g.targetDate ? ` · target ${formatDateKey(g.targetDate, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-display text-lg font-semibold text-ink">{g.progress}%</span>
                      </div>
                      <div className="mt-2"><ProgressBar value={g.progress} color={g.color} /></div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-plum-400">
              <Sparkles size={12} className="mt-0.5 shrink-0" />
              Multi-year goals appear in every year they span, so nothing gets left behind when the calendar turns.
            </p>
          </section>

          <section className="card card-pad">
            <div className="mb-3">
              <p className="eyebrow">Real numbers, no guesswork</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{year} in numbers</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-plum-50/70 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400">Days in year</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">{stats.days}</p>
                <p className="text-[11px] text-plum-400">{isLeapYear(year) ? 'Leap year' : 'Standard year'}</p>
              </div>
              <div className="rounded-2xl bg-plum-50/70 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400">Goals completed</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">{stats.goalsCompleted}</p>
                <p className="text-[11px] text-plum-400">Celebrated in {year}</p>
              </div>
              <div className="rounded-2xl bg-plum-50/70 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400">Events &amp; blocks</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">{stats.events}</p>
                <p className="text-[11px] text-plum-400">On your calendars</p>
              </div>
              <div className="rounded-2xl bg-plum-50/70 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400">Journal entries</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">{stats.journalEntries}</p>
                <p className="text-[11px] text-plum-400">Thoughts kept</p>
              </div>
            </div>
          </section>

          <section className="hero-panel relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft">
            <div className="relative">
              <div className="flex flex-wrap gap-2">
                <Link to={`/monthly?month=${year}-01`} className="btn btn-soft btn-sm"><CalendarDays size={14} /> Monthly plans</Link>
                <Link to={`/yearly?year=${nextYear}`} className="btn btn-ghost btn-sm">Look ahead to {nextYear} <ArrowRight size={13} /></Link>
              </div>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-plum-600">
                <FileText size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                Every year you plan is stored separately — {year}’s vision and review stay here even as the app moves into {nextYear} and beyond.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
