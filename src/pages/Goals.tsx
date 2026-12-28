import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive, Award, CalendarDays, Check, CheckCircle2, ChevronRight, FolderKanban, ListTodo,
  Pencil, Plus, RotateCcw, Search, Sparkles, Target, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  diffDays, formatLongDate, formatShortDate, makeId, nowIso,
} from '../lib/dates';
import { goalTaskStats, milestoneProgress, projectTaskStats } from '../lib/planning';
import { GOAL_HORIZON_META, PROJECT_STATUS_META } from '../data/constants';
import type { Goal } from '../types';
import { GoalForm } from '../components/forms/GoalForm';
import {
  Button, Drawer, EmptyState, Modal, PageHeader, ProgressBar, StatCard,
} from '../components/ui';

const STATUS_META: Record<Goal['status'], { label: string; className: string }> = {
  active: { label: 'In motion', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  paused: { label: 'Resting', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Completed', className: 'bg-plum-100 text-plum-700 border-plum-200' },
  archived: { label: 'Archived', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

function targetLabel(goal: Goal, today: string): { text: string; hint?: string; late?: boolean } {
  if (goal.status === 'completed' && goal.completedAt) {
    return { text: `Completed ${formatShortDate(goal.completedAt.slice(0, 10))}` };
  }
  if (!goal.targetDate) return { text: `Started ${formatShortDate(goal.startDate)}` };
  const diff = diffDays(today, goal.targetDate);
  const base = `Target ${formatShortDate(goal.targetDate)}`;
  if (diff === 0) return { text: base, hint: 'that’s today' };
  if (diff > 0) return { text: base, hint: `${diff} day${diff === 1 ? '' : 's'} to go` };
  return { text: base, hint: `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} past target — still yours to finish`, late: true };
}

export default function Goals() {
  const { state, addItem, updateItem, removeItem, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();

  const [formState, setFormState] = useState<{ open: boolean; goal?: Goal | null }>({ open: false });
  const [detailId, setDetailId] = useState<string | null>(searchParams.get('open'));
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Goal['status']>('active');
  const [horizonFilter, setHorizonFilter] = useState<'all' | Goal['horizon']>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [newMilestone, setNewMilestone] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState('');
  const [newTask, setNewTask] = useState('');

  useEffect(() => {
    const openId = searchParams.get('open');
    if (openId) setDetailId(openId);
    if (searchParams.get('new') === '1') {
      setFormState({ open: true, goal: null });
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const closeDetail = () => {
    setDetailId(null);
    if (searchParams.get('open')) {
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      setSearchParams(next, { replace: true });
    }
    setNewMilestone('');
    setNewMilestoneDate('');
    setNewTask('');
  };

  const categories = useMemo(
    () => Array.from(new Set([...state.goals.map((g) => g.category), ...state.disciplines.map((d) => d.name)])).sort(),
    [state.goals, state.disciplines],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const order: Record<Goal['status'], number> = { active: 0, paused: 1, completed: 2, archived: 3 };
    return state.goals
      .filter((goal) => {
        if (statusFilter !== 'all' && goal.status !== statusFilter) return false;
        if (horizonFilter !== 'all' && goal.horizon !== horizonFilter) return false;
        if (categoryFilter !== 'all' && goal.category !== categoryFilter) return false;
        if (q && !`${goal.title} ${goal.description ?? ''} ${goal.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31') || b.createdAt.localeCompare(a.createdAt);
      });
  }, [state.goals, query, statusFilter, horizonFilter, categoryFilter]);

  const activeGoals = state.goals.filter((g) => g.status === 'active');
  const completedGoals = state.goals.filter((g) => g.status === 'completed');
  const avgActive = activeGoals.length ? Math.round(activeGoals.reduce((sum, g) => sum + g.progress, 0) / activeGoals.length) : 0;
  const milestonesDone = state.milestones.filter((m) => m.done).length;

  const goal = detailId ? state.goals.find((g) => g.id === detailId) ?? null : null;
  const goalMilestones = goal ? state.milestones.filter((m) => m.goalId === goal.id) : [];
  const goalTasks = goal ? state.tasks.filter((t) => t.goalId === goal.id) : [];
  const goalProjects = goal ? state.projects.filter((p) => p.goalId === goal.id) : [];
  const goalProof = goal ? state.proof.filter((p) => p.goalId === goal.id) : [];
  const msProgress = goal ? milestoneProgress(goal.id, state.milestones) : null;
  const taskStats = goal ? goalTaskStats(goal.id, state.tasks) : null;

  const openEdit = (target: Goal) => {
    closeDetail();
    setFormState({ open: true, goal: target });
  };

  const setStatus = (target: Goal, status: Goal['status']) => {
    if (status === 'completed') {
      updateItem('goals', target.id, { status, completedAt: nowIso(), progress: 100 });
      toast('Goal completed — take a moment to be proud.');
    } else if (status === 'archived') {
      updateItem('goals', target.id, { status, completedAt: undefined });
      toast('Goal archived. It stays in your history until you need it.', 'info');
    } else {
      updateItem('goals', target.id, { status, completedAt: undefined });
    }
  };

  const addMilestone = () => {
    if (!goal) return;
    const title = newMilestone.trim();
    if (!title) {
      toast('Give the milestone a short name first.', 'error');
      return;
    }
    addItem('milestones', {
      id: makeId('ms'),
      goalId: goal.id,
      title,
      done: false,
      dueDate: newMilestoneDate || undefined,
      completedAt: undefined,
    });
    setNewMilestone('');
    setNewMilestoneDate('');
  };

  const toggleMilestone = (id: string, done: boolean) => {
    updateItem('milestones', id, { done: !done, completedAt: !done ? nowIso() : undefined });
  };

  const addTaskToGoal = () => {
    if (!goal) return;
    const title = newTask.trim();
    if (!title) {
      toast('Type a task name first.', 'error');
      return;
    }
    addItem('tasks', {
      id: makeId('task'),
      title,
      done: false,
      priority: 'medium',
      goalId: goal.id,
      createdAt: nowIso(),
    });
    setNewTask('');
  };

  const syncFromMilestones = () => {
    if (!goal || msProgress === null) return;
    updateItem('goals', goal.id, { progress: msProgress });
    toast('Progress synced from milestones');
  };

  return (
    <div>
      <PageHeader
        eyebrow="What matters across years"
        title="Goals & Milestones"
        description="Short-term, yearly and multi-year goals live here until you complete, archive or edit them. Progress is yours to define."
        actions={<Button onClick={() => setFormState({ open: true, goal: null })}><Plus size={16} /> New goal</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active goals" value={activeGoals.length} hint="In motion right now" icon={<Target size={17} />} />
        <StatCard label="Average progress" value={`${avgActive}%`} hint="Across active goals" icon={<Sparkles size={17} />} tone="lilac" />
        <StatCard label="Goals completed" value={completedGoals.length} hint="Kept in your history" icon={<CheckCircle2 size={17} />} tone="green" />
        <StatCard label="Milestones reached" value={milestonesDone} hint={`${state.milestones.length} total milestones`} icon={<Award size={17} />} tone="amber" />
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-3.5 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-0 flex-1 lg:min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search goals…" className="input input-sm pl-9" aria-label="Search goals" />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-plum-100 bg-white/70 p-1">
          {(['active', 'paused', 'completed', 'archived', 'all'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${statusFilter === status ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}
            >
              {status === 'paused' ? 'Resting' : status}
            </button>
          ))}
        </div>
        <select value={horizonFilter} onChange={(e) => setHorizonFilter(e.target.value as typeof horizonFilter)} className="input input-sm w-auto" aria-label="Filter by horizon">
          <option value="all">All horizons</option>
          <option value="short">Short-term</option>
          <option value="yearly">Yearly</option>
          <option value="multi-year">Multi-year</option>
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by life area">
          <option value="all">All life areas</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          {state.goals.length === 0 ? (
            <EmptyState
              icon={Target}
              title="Your goals will live here"
              description="Begin with one thing that matters — a language you want to speak, a degree milestone, a project close to your heart. It will remain here across every year until you decide otherwise."
              action={<Button onClick={() => setFormState({ open: true, goal: null })}><Plus size={15} /> Create your first goal</Button>}
            />
          ) : (
            <EmptyState
              icon={Search}
              title="No goals match these filters"
              description="Try another status, horizon or search term."
              action={<Button variant="soft" onClick={() => { setQuery(''); setStatusFilter('all'); setHorizonFilter('all'); setCategoryFilter('all'); }}>Clear filters</Button>}
            />
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((g) => {
            const ms = state.milestones.filter((m) => m.goalId === g.id);
            const msDone = ms.filter((m) => m.done).length;
            const tasks = goalTaskStats(g.id, state.tasks);
            const projects = state.projects.filter((p) => p.goalId === g.id);
            const due = targetLabel(g, today);
            const statusMeta = STATUS_META[g.status];
            return (
              <article
                key={g.id}
                className="card card-pad relative flex cursor-pointer flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift"
                onClick={() => setDetailId(g.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetailId(g.id); } }}
              >
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${g.color}, ${g.color}55)` }} />
                <div className="mt-1 flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="chip chip-soft">{g.category}</span>
                    <span className="chip chip-soft">{GOAL_HORIZON_META[g.horizon]}</span>
                  </div>
                  <span className={`chip border ${statusMeta.className}`}>{statusMeta.label}</span>
                </div>
                <h3 className="mt-3 font-display text-[26px] font-semibold leading-[1.1] text-ink">{g.title}</h3>
                {g.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-plum-500">{g.description}</p>}

                <div className="mt-4 flex-1" />

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-plum-600">Progress</span>
                    <span className="font-display text-2xl font-semibold text-ink">{g.progress}%</span>
                  </div>
                  <ProgressBar value={g.progress} color={g.color} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-plum-400">
                  {ms.length > 0 && <span className="inline-flex items-center gap-1"><Award size={12} /> {msDone}/{ms.length} milestones</span>}
                  {tasks.total > 0 && <span className="inline-flex items-center gap-1"><ListTodo size={12} /> {tasks.done}/{tasks.total} tasks</span>}
                  {projects.length > 0 && <span className="inline-flex items-center gap-1"><FolderKanban size={12} /> {projects.length} project{projects.length > 1 ? 's' : ''}</span>}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-plum-100/70 pt-3">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-plum-600"><CalendarDays size={13} /> {due.text}</p>
                    {due.hint && <p className={`mt-0.5 text-[11px] ${due.late ? 'text-amber-600' : 'text-plum-400'}`}>{due.hint}</p>}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">Open <ChevronRight size={14} /></span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Goal detail drawer */}
      <Drawer
        open={Boolean(goal)}
        onClose={closeDetail}
        title={goal?.title ?? ''}
        subtitle={goal ? `${goal.category} · ${GOAL_HORIZON_META[goal.horizon]} · started ${formatShortDate(goal.startDate)}` : undefined}
        wide
        footer={goal ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={() => openEdit(goal)}><Pencil size={14} /> Edit goal</Button>
            <div className="flex flex-wrap gap-2">
              {goal.status === 'completed' ? (
                <Button variant="soft" size="sm" onClick={() => setStatus(goal, 'active')}><RotateCcw size={14} /> Reopen goal</Button>
              ) : (
                <Button size="sm" onClick={() => setStatus(goal, 'completed')}><CheckCircle2 size={14} /> Mark complete</Button>
              )}
              {goal.status !== 'archived' && (
                <Button variant="soft" size="sm" onClick={() => setStatus(goal, 'archived')}><Archive size={14} /> Archive</Button>
              )}
              {goal.status === 'archived' && (
                <Button variant="soft" size="sm" onClick={() => setStatus(goal, 'active')}><RotateCcw size={14} /> Restore to active</Button>
              )}
            </div>
          </div>
        ) : undefined}
      >
        {goal && (
          <div className="space-y-6">
            {goal.description && <p className="rounded-2xl bg-plum-50/70 px-4 py-3.5 text-sm leading-relaxed text-plum-700">{goal.description}</p>}

            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <p className="eyebrow">Progress</p>
                <span className="font-display text-3xl font-semibold text-ink">{goal.progress}%</span>
              </div>
              <ProgressBar value={goal.progress} color={goal.color} />
              <input
                type="range"
                min={0}
                max={100}
                value={goal.progress}
                onChange={(e) => updateItem('goals', goal.id, { progress: Number(e.target.value) })}
                className="mt-3 h-2 w-full cursor-pointer"
                aria-label="Adjust goal progress"
              />
              {msProgress !== null && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-xs text-plum-500">
                  <span>Milestones suggest {msProgress}% ({goalMilestones.filter((m) => m.done).length} of {goalMilestones.length} done).</span>
                  {msProgress !== goal.progress && (
                    <button type="button" onClick={syncFromMilestones} className="font-semibold text-[var(--accent)] hover:underline">Sync to {msProgress}%</button>
                  )}
                </div>
              )}
              {taskStats && taskStats.total > 0 && (
                <p className="mt-2 text-xs text-plum-400">Linked tasks: {taskStats.done} of {taskStats.total} done.</p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-plum-400">
                {targetLabel(goal, today).text}{targetLabel(goal, today).hint ? ` · ${targetLabel(goal, today).hint}` : ''}
              </p>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="eyebrow">Milestones</p>
                <span className="text-xs font-semibold text-plum-400">{goalMilestones.filter((m) => m.done).length}/{goalMilestones.length}</span>
              </div>
              {goalMilestones.length === 0 ? (
                <p className="mb-3 rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-3 text-sm text-plum-500">Break the goal into a few meaningful steps. Small milestones make progress visible.</p>
              ) : (
                <ul className="mb-3 space-y-2">
                  {[...goalMilestones].sort((a, b) => (a.done === b.done ? (a.dueDate || '9999').localeCompare(b.dueDate || '9999') : a.done ? 1 : -1)).map((m) => (
                    <li key={m.id} className="flex items-start gap-2.5 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleMilestone(m.id, m.done)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${m.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)]'}`}
                        aria-label={m.done ? `Reopen milestone ${m.title}` : `Complete milestone ${m.title}`}
                      >
                        <Check size={13} strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-semibold leading-snug ${m.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{m.title}</p>
                        {m.dueDate && <p className="mt-0.5 text-[11px] font-medium text-plum-400">{m.done && m.completedAt ? `Reached ${formatShortDate(m.completedAt.slice(0, 10))}` : `Target ${formatShortDate(m.dueDate)}`}</p>}
                      </div>
                      <button type="button" onClick={() => removeItem('milestones', m.id)} className="rounded-full p-1 text-plum-300 transition hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete milestone ${m.title}`}>
                        <Trash2 size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-col gap-2 rounded-2xl bg-plum-50/70 p-3 sm:flex-row sm:items-center">
                <input
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMilestone(); } }}
                  placeholder="Add a milestone…"
                  className="input input-sm flex-1"
                  aria-label="New milestone title"
                />
                <input type="date" value={newMilestoneDate} onChange={(e) => setNewMilestoneDate(e.target.value)} className="input input-sm sm:w-[150px]" aria-label="Milestone target date (optional)" />
                <Button size="sm" onClick={addMilestone}><Plus size={14} /> Add</Button>
              </div>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="eyebrow">Related tasks</p>
                <span className="text-xs font-semibold text-plum-400">{goalTasks.filter((t) => t.done).length}/{goalTasks.length}</span>
              </div>
              {goalTasks.length === 0 ? (
                <p className="mb-3 rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-3 text-sm text-plum-500">No tasks are linked to this goal yet.</p>
              ) : (
                <ul className="mb-3 space-y-1.5">
                  {goalTasks.map((t) => (
                    <li key={t.id} className="flex items-center gap-2.5 rounded-2xl border border-plum-100/70 bg-white/65 px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => updateItem('tasks', t.id, { done: !t.done, completedAt: !t.done ? nowIso() : undefined })}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${t.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)]'}`}
                        aria-label={t.done ? `Reopen task ${t.title}` : `Complete task ${t.title}`}
                      >
                        <Check size={12} strokeWidth={3} />
                      </button>
                      <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${t.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{t.title}</span>
                      {t.dueDate && <span className="shrink-0 text-[11px] text-plum-400">{formatShortDate(t.dueDate)}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTaskToGoal(); } }}
                  placeholder="Add a task linked to this goal…"
                  className="input input-sm flex-1"
                  aria-label="New linked task"
                />
                <Button size="sm" variant="soft" onClick={addTaskToGoal}><Plus size={14} /> Add</Button>
              </div>
            </section>

            {goalProjects.length > 0 && (
              <section>
                <p className="eyebrow mb-2">Projects</p>
                <div className="space-y-2">
                  {goalProjects.map((p) => {
                    const stats = projectTaskStats(state, p.id);
                    const meta = PROJECT_STATUS_META[p.status];
                    return (
                      <Link key={p.id} to={`/projects/${p.id}`} onClick={closeDetail} className="row-hover flex items-center gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{p.title}</p>
                          <p className="mt-0.5 text-[11px] text-plum-400">{stats.done}/{stats.total} tasks · {stats.percent}%</p>
                        </div>
                        <span className={`chip border ${meta.className}`}>{meta.label}</span>
                        <ChevronRight size={15} className="shrink-0 text-plum-300" />
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {goalProof.length > 0 && (
              <section>
                <p className="eyebrow mb-2">Proof log</p>
                <ul className="space-y-2">
                  {goalProof.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-2.5">
                      <Award size={15} className="shrink-0 text-[var(--accent)]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{p.title}</p>
                        <p className="text-[11px] text-plum-400">{formatLongDate(p.date)} · {p.category}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {goal.status === 'completed' && goal.completedAt && (
              <p className="rounded-2xl bg-[var(--accent-2-soft)] px-4 py-3 text-sm font-medium text-[var(--theme-ink)]">
                Completed on {formatLongDate(goal.completedAt.slice(0, 10))}. This goal stays in your history for as long as you like.
              </p>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        open={formState.open}
        onClose={() => setFormState({ open: false, goal: null })}
        title={formState.goal ? 'Edit goal' : 'Create a goal'}
        subtitle="Goals can span months or years, and stay with you until completed, archived or edited."
        size="lg"
      >
        <GoalForm
          goal={formState.goal}
          onDone={() => setFormState({ open: false, goal: null })}
          onCancel={() => setFormState({ open: false, goal: null })}
        />
      </Modal>
    </div>
  );
}
