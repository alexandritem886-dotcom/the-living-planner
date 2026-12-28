import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award, CalendarDays, Check, ChevronRight, FolderKanban, FolderPlus,
  LayoutGrid, List, Pencil, Plus, Search, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { diffDays, formatShortDate, makeId, nowIso } from '../lib/dates';
import { projectTaskStats } from '../lib/planning';
import { PRIORITY_META, PROJECT_STATUS_META, TASK_CATEGORIES } from '../data/constants';
import type { Project, Task } from '../types';
import { ProjectForm } from '../components/forms/ProjectForm';
import { TaskForm } from '../components/forms/TaskForm';
import { Button, ConfirmDialog, EmptyState, Modal, PageHeader, ProgressBar } from '../components/ui';

const PROJECT_STATUSES: Project['status'][] = ['planning', 'active', 'on_hold', 'completed'];

function TaskRow({
  task, onEdit, onDelete, showProject = true,
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  showProject?: boolean;
}) {
  const { state, updateItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const project = task.projectId ? state.projects.find((p) => p.id === task.projectId) : undefined;
  const goal = task.goalId ? state.goals.find((g) => g.id === task.goalId) : undefined;
  const overdue = !task.done && task.dueDate && task.dueDate < today;
  const dueToday = !task.done && task.dueDate === today;

  const toggle = () => {
    const next = !task.done;
    updateItem('tasks', task.id, { done: next, completedAt: next ? nowIso() : undefined });
    if (next) toast('Task complete — gently well done.');
  };

  return (
    <li className={`flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/70 px-3.5 py-3 transition ${task.done ? 'opacity-70' : ''}`}>
      <button
        type="button"
        onClick={toggle}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
          task.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)] hover:text-[var(--accent)]'
        }`}
        aria-label={task.done ? `Reopen task ${task.title}` : `Complete task ${task.title}`}
      >
        <Check size={12} strokeWidth={3} />
      </button>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold leading-snug ${task.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{task.title}</p>
        {task.notes && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-plum-500">{task.notes}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className={`chip ${PRIORITY_META[task.priority]?.className ?? 'chip-soft'}`}>{PRIORITY_META[task.priority]?.label ?? task.priority}</span>
          {task.category && <span className="chip chip-soft">{task.category}</span>}
          {showProject && project && (
            <Link to={`/projects/${project.id}`} className="chip chip-soft transition hover:border-plum-300">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: project.color }} /> {project.title}
            </Link>
          )}
          {showProject && goal && (
            <Link to={`/goals?open=${goal.id}`} className="chip chip-soft transition hover:border-plum-300">
              <Award size={11} /> {goal.title}
            </Link>
          )}
          {task.dueDate && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${overdue ? 'text-amber-600' : dueToday ? 'text-[var(--accent)]' : 'text-plum-400'}`}>
              <CalendarDays size={11} />
              {overdue ? `Past due · ${formatShortDate(task.dueDate)}` : dueToday ? 'Due today' : formatShortDate(task.dueDate)}
              {task.dueTime ? ` · ${task.dueTime}` : ''}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" onClick={() => onEdit(task)} className="icon-btn h-8 w-8" aria-label={`Edit task ${task.title}`}><Pencil size={14} /></button>
        <button type="button" onClick={() => onDelete(task)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete task ${task.title}`}><Trash2 size={14} /></button>
      </div>
    </li>
  );
}

export default function Projects() {
  const { state, addItem, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab: 'projects' | 'tasks' = searchParams.get('tab') === 'tasks' ? 'tasks' : 'projects';
  const query = searchParams.get('q') ?? '';

  const tasksTabRef = tab === 'tasks';

  const [projectView, setProjectView] = useState<'board' | 'list'>('board');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('open');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [quickTask, setQuickTask] = useState('');

  const [projectForm, setProjectForm] = useState<{ open: boolean; project?: Project | null }>({ open: false });
  const [taskForm, setTaskForm] = useState<{ open: boolean; task?: Task | null }>({ open: false });
  const [deleteTask, setDeleteTask] = useState<Task | null>(null);

  const setQuery = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value); else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const setTab = (next: 'projects' | 'tasks') => {
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'tasks') nextParams.set('tab', 'tasks'); else nextParams.delete('tab');
    setSearchParams(nextParams, { replace: true });
  };

  const categories = useMemo(
    () => Array.from(new Set([...TASK_CATEGORIES, ...state.tasks.map((t) => t.category).filter((c): c is string => Boolean(c))])),
    [state.tasks],
  );

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.projects
      .filter((p) => !q || `${p.title} ${p.description ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999') || b.createdAt.localeCompare(a.createdAt));
  }, [state.projects, query]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const priorityOrder: Record<Task['priority'], number> = { high: 0, medium: 1, low: 2 };
    return state.tasks
      .filter((t) => {
        if (statusFilter === 'open' && t.done) return false;
        if (statusFilter === 'done' && !t.done) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (projectFilter !== 'all') {
          if (projectFilter === 'none' ? Boolean(t.projectId) : t.projectId !== projectFilter) return false;
        }
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (q && !`${t.title} ${t.notes ?? ''} ${t.category ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const dueCmp = (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
        if (dueCmp !== 0) return dueCmp;
        const prioCmp = priorityOrder[a.priority] - priorityOrder[b.priority];
        if (prioCmp !== 0) return prioCmp;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [state.tasks, query, statusFilter, priorityFilter, projectFilter, categoryFilter]);

  const openTaskCount = state.tasks.filter((t) => !t.done).length;
  const doneTaskCount = state.tasks.filter((t) => t.done).length;
  const overdueCount = state.tasks.filter((t) => !t.done && t.dueDate && t.dueDate < today).length;
  const activeProjectCount = state.projects.filter((p) => p.status === 'active').length;

  const clearTaskFilters = () => {
    setStatusFilter('open');
    setPriorityFilter('all');
    setProjectFilter('all');
    setCategoryFilter('all');
    setQuery('');
  };

  const submitQuickTask = () => {
    const title = quickTask.trim();
    if (!title) return;
    addItem('tasks', {
      id: makeId('task'),
      title,
      done: false,
      priority: 'medium',
      category: categoryFilter !== 'all' ? categoryFilter : undefined,
      projectId: projectFilter !== 'all' && projectFilter !== 'none' ? projectFilter : undefined,
      createdAt: nowIso(),
    });
    setQuickTask('');
    toast('Task added');
  };

  const confirmDeleteTask = () => {
    if (!deleteTask) return;
    update((prev) => ({ tasks: prev.tasks.filter((t) => t.id !== deleteTask.id) }));
    toast('Task deleted', 'info');
  };

  const hasTaskFilters = Boolean(query) || statusFilter !== 'open' || priorityFilter !== 'all' || projectFilter !== 'all' || categoryFilter !== 'all';

  return (
    <div>
      <PageHeader
        eyebrow="Ideas into motion"
        title="Projects & Tasks"
        description="Bigger things move in projects; everyday steps live as tasks. Link either to a goal so your effort adds up."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => setProjectForm({ open: true, project: null })}><FolderPlus size={16} /> New project</Button>
            <Button onClick={() => setTaskForm({ open: true, task: null })}><Plus size={16} /> New task</Button>
          </div>
        )}
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-full border border-white/80 bg-white/70 p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('projects')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${tab === 'projects' ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-plum-500 hover:text-plum-700'}`}
          >
            <FolderKanban size={15} /> Projects <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${tab === 'projects' ? 'bg-white/25' : 'bg-plum-100/80'}`}>{state.projects.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${tasksTabRef ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-plum-500 hover:text-plum-700'}`}
          >
            <Check size={15} /> Tasks <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${tasksTabRef ? 'bg-white/25' : 'bg-plum-100/80'}`}>{openTaskCount}</span>
          </button>
        </div>
        <p className="text-xs font-medium text-plum-400">
          {openTaskCount} open · {doneTaskCount} done · {overdueCount} gently past due · {activeProjectCount} active project{activeProjectCount === 1 ? '' : 's'}
        </p>
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'tasks' ? 'Search tasks…' : 'Search projects…'}
            className="input input-sm pl-9"
            aria-label={tab === 'tasks' ? 'Search tasks' : 'Search projects'}
          />
        </div>
        {tab === 'projects' ? (
          <div className="flex items-center gap-1 rounded-full border border-plum-100 bg-white/70 p-1">
            <button type="button" onClick={() => setProjectView('board')} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${projectView === 'board' ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}><LayoutGrid size={13} /> Board</button>
            <button type="button" onClick={() => setProjectView('list')} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${projectView === 'list' ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}><List size={13} /> List</button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 rounded-full border border-plum-100 bg-white/70 p-1">
              {(['open', 'done', 'all'] as const).map((s) => (
                <button key={s} type="button" onClick={() => setStatusFilter(s)} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${statusFilter === s ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}>{s}</button>
              ))}
            </div>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by priority">
              <option value="all">Any priority</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by project">
              <option value="all">All projects</option>
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              <option value="none">No project</option>
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by category">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </>
        )}
      </div>

      {tab === 'projects' && (
        <>
          {state.projects.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="A project gathers related tasks, notes and updates in one place — like a thesis, a portfolio, an event or a personal challenge."
                action={<Button onClick={() => setProjectForm({ open: true, project: null })}><FolderPlus size={15} /> Create your first project</Button>}
              />
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Search}
                title="No projects match your search"
                description="Try a different word, or clear the search."
                action={<Button variant="soft" onClick={() => setQuery('')}>Clear search</Button>}
              />
            </div>
          ) : projectView === 'board' ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {PROJECT_STATUSES.map((status) => {
                const meta = PROJECT_STATUS_META[status];
                const column = filteredProjects.filter((p) => p.status === status);
                return (
                  <section key={status} className="rounded-[26px] border border-white/70 bg-white/40 p-3">
                    <div className="mb-3 flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                        <h2 className="font-display text-xl font-semibold text-ink">{meta.label}</h2>
                      </div>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-plum-500">{column.length}</span>
                    </div>
                    <div className="space-y-3">
                      {column.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-plum-200/80 px-3 py-5 text-center text-xs text-plum-400">Nothing here right now.</p>
                      ) : column.map((p) => {
                        const stats = projectTaskStats(state, p.id);
                        const goal = p.goalId ? state.goals.find((g) => g.id === p.goalId) : undefined;
                        return (
                          <article key={p.id} className="group relative rounded-2xl border border-white/90 bg-white/85 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lift">
                            <span className="absolute inset-x-0 top-0 h-1 rounded-t-2xl" style={{ backgroundColor: p.color }} />
                            <Link to={`/projects/${p.id}`} className="block p-4 pb-3">
                              <h3 className="font-display text-xl font-semibold leading-tight text-ink">{p.title}</h3>
                              {p.description && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-plum-500">{p.description}</p>}
                              {goal && <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-plum-500"><Award size={11} className="text-[var(--accent)]" /> {goal.title}</p>}
                              <div className="mt-3">
                                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-plum-500">
                                  <span>{stats.done}/{stats.total} tasks</span>
                                  <span>{stats.percent}%</span>
                                </div>
                                <ProgressBar value={stats.percent} color={p.color} />
                              </div>
                              {p.targetDate && (
                                <p className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-plum-400">
                                  <CalendarDays size={11} /> Target {formatShortDate(p.targetDate)}
                                  {status !== 'completed' && (
                                    <span className={p.targetDate < today ? 'text-amber-600' : ''}>
                                      · {diffDays(today, p.targetDate) >= 0 ? `${diffDays(today, p.targetDate)}d to go` : `${Math.abs(diffDays(today, p.targetDate))}d past`}
                                    </span>
                                  )}
                                </p>
                              )}
                            </Link>
                            <button
                              type="button"
                              onClick={() => setProjectForm({ open: true, project: p })}
                              className="icon-btn absolute right-2.5 top-3 h-7 w-7 bg-white/80 opacity-100 shadow-sm sm:opacity-0 sm:group-hover:opacity-100"
                              aria-label={`Edit project ${p.title}`}
                            >
                              <Pencil size={13} />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="card divide-y divide-plum-100/70 overflow-hidden">
              {filteredProjects.map((p) => {
                const stats = projectTaskStats(state, p.id);
                const meta = PROJECT_STATUS_META[p.status];
                const goal = p.goalId ? state.goals.find((g) => g.id === p.goalId) : undefined;
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition hover:bg-white/60 sm:flex-nowrap">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/projects/${p.id}`} className="font-display text-xl font-semibold leading-tight text-ink hover:text-[var(--accent)]">{p.title}</Link>
                      <p className="mt-0.5 truncate text-xs text-plum-500">
                        {goal ? `Goal: ${goal.title} · ` : ''}{stats.done}/{stats.total} tasks · {stats.percent}%
                        {p.targetDate ? ` · target ${formatShortDate(p.targetDate)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`chip border ${meta.className}`}>{meta.label}</span>
                      <button type="button" onClick={() => setProjectForm({ open: true, project: p })} className="icon-btn h-8 w-8" aria-label={`Edit project ${p.title}`}><Pencil size={14} /></button>
                      <Link to={`/projects/${p.id}`} className="icon-btn h-8 w-8" aria-label={`Open project ${p.title}`}><ChevronRight size={16} /></Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'tasks' && (
        <>
          <div className="card mb-4 flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center">
            <input
              value={quickTask}
              onChange={(e) => setQuickTask(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitQuickTask(); } }}
              placeholder="Quick add a task and press Enter…"
              className="input input-sm flex-1"
              aria-label="Quick add task"
            />
            <Button size="sm" onClick={submitQuickTask}><Plus size={14} /> Add task</Button>
          </div>

          {state.tasks.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Check}
                title="No tasks yet"
                description="Capture the next small step — a reading, an email, a practice session. You can add dates, priorities, projects and goals whenever you like."
                action={<Button onClick={() => setTaskForm({ open: true, task: null })}><Plus size={15} /> Add your first task</Button>}
              />
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Search}
                title="No tasks match these filters"
                description="Nothing to see here — try a different status, project or search."
                action={<Button variant="soft" onClick={clearTaskFilters}>Clear task filters</Button>}
              />
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between px-1 text-xs font-semibold text-plum-400">
                <span>{filteredTasks.length} task{filteredTasks.length === 1 ? '' : 's'}{hasTaskFilters ? ' matching' : ''}</span>
                {hasTaskFilters && <button type="button" onClick={clearTaskFilters} className="link text-xs">Clear filters</button>}
              </div>
              <ul className="space-y-2.5">
                {filteredTasks.map((task) => (
                  <TaskRow key={task.id} task={task} onEdit={(t) => setTaskForm({ open: true, task: t })} onDelete={setDeleteTask} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <Modal
        open={projectForm.open}
        onClose={() => setProjectForm({ open: false, project: null })}
        title={projectForm.project ? 'Edit project' : 'Create a project'}
        subtitle="Projects can live on their own or connect to a goal."
        size="lg"
      >
        <ProjectForm
          project={projectForm.project}
          onDone={() => setProjectForm({ open: false, project: null })}
          onCancel={() => setProjectForm({ open: false, project: null })}
        />
      </Modal>

      <Modal
        open={taskForm.open}
        onClose={() => setTaskForm({ open: false, task: null })}
        title={taskForm.task ? 'Edit task' : 'Add a task'}
        subtitle={taskForm.task ? undefined : 'Give it a date, a priority, or link it to a project or goal.'}
        size="lg"
      >
        <TaskForm
          task={taskForm.task}
          defaults={!taskForm.task && projectFilter !== 'all' && projectFilter !== 'none' ? { projectId: projectFilter } : undefined}
          onDone={() => setTaskForm({ open: false, task: null })}
          onCancel={() => setTaskForm({ open: false, task: null })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTask)}
        onClose={() => setDeleteTask(null)}
        onConfirm={confirmDeleteTask}
        title="Delete this task?"
        description={deleteTask ? `“${deleteTask.title}” will be removed permanently.` : ''}
        confirmLabel="Delete task"
        danger
      />
    </div>
  );
}
