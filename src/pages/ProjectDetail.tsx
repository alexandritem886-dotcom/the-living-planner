import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Award, CalendarDays, Check, FolderKanban, MessageSquarePlus, Pencil, Plus, Send, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  formatMediumDate, formatShortDate, formatTime12, getZonedParts, isoToDateKeyInTimezone,
  makeId, nowIso,
} from '../lib/dates';
import { projectTaskStats } from '../lib/planning';
import { PRIORITY_META, PROJECT_STATUS_META } from '../data/constants';
import type { Project, Task } from '../types';
import { ProjectForm } from '../components/forms/ProjectForm';
import { TaskForm } from '../components/forms/TaskForm';
import {
  Button, ConfirmDialog, EmptyState, Modal, PageHeader, ProgressBar, StatCard,
} from '../components/ui';

export default function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { state, addItem, updateItem, removeItem, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();

  const project = state.projects.find((p) => p.id === projectId) ?? null;
  const [projectForm, setProjectForm] = useState<{ open: boolean; project?: Project | null }>({ open: false });
  const [taskForm, setTaskForm] = useState<{ open: boolean; task?: Task | null }>({ open: false });
  const [deleteTask, setDeleteTask] = useState<Task | null>(null);
  const [quickTask, setQuickTask] = useState('');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('all');
  const [updateText, setUpdateText] = useState('');

  const projectTasks = useMemo(
    () => state.tasks
      .filter((t) => t.projectId === projectId)
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31') || b.createdAt.localeCompare(a.createdAt);
      }),
    [state.tasks, projectId],
  );

  const updates = useMemo(
    () => state.projectUpdates
      .filter((u) => u.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.projectUpdates, projectId],
  );

  if (!project) {
    return (
      <div className="card">
        <EmptyState
          icon={FolderKanban}
          title="This project could not be found"
          description="It may have been deleted, or the link may be out of date. Your other projects are waiting for you."
          action={<Button onClick={() => navigate('/projects')}><ArrowLeft size={15} /> Back to Projects &amp; Tasks</Button>}
        />
      </div>
    );
  }

  const goal = project.goalId ? state.goals.find((g) => g.id === project.goalId) : undefined;
  const stats = projectTaskStats(state, project.id);
  const meta = PROJECT_STATUS_META[project.status];
  const filteredTasks = projectTasks.filter((t) => {
    if (taskFilter === 'open') return !t.done;
    if (taskFilter === 'done') return t.done;
    return true;
  });

  const formatUpdateTime = (iso: string) => {
    const d = new Date(iso);
    const tz = state.settings.timezone;
    if (Number.isNaN(d.getTime())) return '';
    return `${formatMediumDate(isoToDateKeyInTimezone(iso, tz))} · ${formatTime12(getZonedParts(d, tz).time)}`;
  };

  const submitQuickTask = () => {
    const title = quickTask.trim();
    if (!title) return;
    addItem('tasks', {
      id: makeId('task'),
      title,
      done: false,
      priority: 'medium',
      projectId: project.id,
      goalId: project.goalId,
      createdAt: nowIso(),
    });
    setQuickTask('');
    toast('Task added to this project');
  };

  const toggleTask = (task: Task) => {
    const next = !task.done;
    updateItem('tasks', task.id, { done: next, completedAt: next ? nowIso() : undefined });
    if (next) toast('Task complete — gently well done.');
  };

  const confirmDeleteTask = () => {
    if (!deleteTask) return;
    update((prev) => ({ tasks: prev.tasks.filter((t) => t.id !== deleteTask.id) }));
    toast('Task deleted', 'info');
  };

  const postUpdate = () => {
    const text = updateText.trim();
    if (!text) {
      toast('Write a short note or update first.', 'error');
      return;
    }
    addItem('projectUpdates', { id: makeId('pupd'), projectId: project.id, text, createdAt: nowIso() });
    setUpdateText('');
    toast('Project note added');
  };

  return (
    <div>
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-plum-500 transition hover:text-[var(--accent)]">
        <ArrowLeft size={14} /> All projects &amp; tasks
      </Link>

      <PageHeader
        eyebrow="Project workspace"
        title={project.title}
        description={project.description || 'A space for this project’s tasks, notes and progress.'}
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => setProjectForm({ open: true, project })}><Pencil size={15} /> Edit project</Button>
            <Button onClick={() => setTaskForm({ open: true, task: null })}><Plus size={16} /> Add task</Button>
          </div>
        )}
      />

      <div className="card card-pad mb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip border ${meta.className}`}><span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} /> {meta.label}</span>
            <select
              value={project.status}
              onChange={(e) => {
                const status = e.target.value as Project['status'];
                updateItem('projects', project.id, { status });
                toast(`Project moved to “${PROJECT_STATUS_META[status].label}”`);
              }}
              className="input input-sm w-auto rounded-full"
              aria-label="Change project status"
            >
              <option value="planning">Planning</option>
              <option value="active">In motion</option>
              <option value="on_hold">On hold</option>
              <option value="completed">Completed</option>
            </select>
            {goal && (
              <Link to={`/goals?open=${goal.id}`} className="chip chip-accent transition hover:brightness-95">
                <Award size={12} /> Goal: {goal.title}
              </Link>
            )}
            {project.startDate && <span className="inline-flex items-center gap-1 text-xs font-medium text-plum-500"><CalendarDays size={13} /> Started {formatShortDate(project.startDate)}</span>}
            {project.targetDate && (
              <span className={`inline-flex items-center gap-1 text-xs font-medium ${project.status !== 'completed' && project.targetDate < today ? 'text-amber-600' : 'text-plum-500'}`}>
                <CalendarDays size={13} /> Target {formatShortDate(project.targetDate)}
              </span>
            )}
          </div>
          <div className="w-full max-w-md">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-plum-600">
              <span>Task progress</span>
              <span className="font-display text-xl font-semibold text-ink">{stats.percent}%</span>
            </div>
            <ProgressBar value={stats.percent} color={project.color} />
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Tasks done" value={`${stats.done}/${stats.total}`} hint={stats.total === 0 ? 'No tasks yet' : `${stats.percent}% complete`} icon={<Check size={17} />} />
        <StatCard label="Open tasks" value={stats.open} hint="Still in motion" icon={<FolderKanban size={17} />} tone="lilac" />
        <StatCard label="Project notes" value={updates.length} hint="Updates & reflections" icon={<MessageSquarePlus size={17} />} tone="amber" />
        <StatCard
          label="Target"
          value={project.targetDate ? formatShortDate(project.targetDate) : 'Open'}
          hint={project.targetDate ? (project.targetDate < today && project.status !== 'completed' ? 'Target date has passed — still yours' : 'Flexible target date') : 'No target date set'}
          icon={<CalendarDays size={17} />}
          tone="green"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card card-pad">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Steps &amp; deliverables</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Project tasks</h2>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-plum-100 bg-white/70 p-1">
              {(['all', 'open', 'done'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTaskFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${taskFilter === f ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}
                >
                  {f === 'all' ? `All (${projectTasks.length})` : f === 'open' ? `Open (${stats.open})` : `Done (${stats.done})`}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={quickTask}
              onChange={(e) => setQuickTask(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitQuickTask(); } }}
              placeholder="Add a task to this project and press Enter…"
              className="input input-sm flex-1"
              aria-label="Quick add project task"
            />
            <Button size="sm" onClick={submitQuickTask}><Plus size={14} /> Add task</Button>
          </div>

          {projectTasks.length === 0 ? (
            <EmptyState
              icon={Check}
              title="No tasks in this project yet"
              description="Break the project into small, doable steps. Use the box above to add the first one."
              compact
            />
          ) : filteredTasks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-5 text-center text-sm text-plum-500">
              {taskFilter === 'open' ? 'Everything in this project is done. Lovely work.' : 'No completed tasks yet — they will gather here.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {filteredTasks.map((task) => {
                const overdue = !task.done && task.dueDate && task.dueDate < today;
                return (
                  <li key={task.id} className={`flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/70 px-3.5 py-3 transition ${task.done ? 'opacity-70' : ''}`}>
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${task.done ? 'border-transparent bg-[var(--accent)] text-white' : 'border-plum-300 text-transparent hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                      aria-label={task.done ? `Reopen task ${task.title}` : `Complete task ${task.title}`}
                    >
                      <Check size={12} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-snug ${task.done ? 'text-plum-400 line-through' : 'text-ink'}`}>{task.title}</p>
                      {task.notes && <p className="mt-1 text-xs leading-relaxed text-plum-500">{task.notes}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className={`chip ${PRIORITY_META[task.priority]?.className ?? 'chip-soft'}`}>{PRIORITY_META[task.priority]?.label ?? task.priority}</span>
                        {task.category && <span className="chip chip-soft">{task.category}</span>}
                        {task.dueDate && (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${overdue ? 'text-amber-600' : 'text-plum-400'}`}>
                            <CalendarDays size={11} /> {overdue ? `Past due · ${formatShortDate(task.dueDate)}` : task.dueDate === today ? 'Due today' : formatShortDate(task.dueDate)}
                            {task.dueTime ? ` · ${formatTime12(task.dueTime)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button type="button" onClick={() => setTaskForm({ open: true, task })} className="icon-btn h-8 w-8" aria-label={`Edit task ${task.title}`}><Pencil size={14} /></button>
                      <button type="button" onClick={() => setDeleteTask(task)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete task ${task.title}`}><Trash2 size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card card-pad h-fit">
          <div className="mb-3">
            <p className="eyebrow">Running log</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Notes &amp; updates</h2>
          </div>
          <label className="block">
            <span className="sr-only">Add a project note or update</span>
            <textarea
              value={updateText}
              onChange={(e) => setUpdateText(e.target.value)}
              rows={3}
              placeholder="A decision, a small win, a blocker, a thought for next time…"
              className="input resize-none leading-relaxed"
            />
          </label>
          <div className="mt-2 flex justify-end">
            <Button size="sm" onClick={postUpdate}><Send size={14} /> Post update</Button>
          </div>

          <div className="mt-5">
            {updates.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                No updates yet. Notes you add here stay with the project as a little timeline of how it came together.
              </p>
            ) : (
              <ol className="space-y-3">
                {updates.map((u) => (
                  <li key={u.id} className="group relative rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                    <p className="whitespace-pre-wrap pr-6 text-sm leading-relaxed text-plum-700">{u.text}</p>
                    <p className="mt-2 text-[11px] font-medium text-plum-400">{formatUpdateTime(u.createdAt)}</p>
                    <button
                      type="button"
                      onClick={() => { removeItem('projectUpdates', u.id); toast('Update removed', 'info'); }}
                      className="absolute right-2 top-2 rounded-full p-1.5 text-plum-300 transition hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label="Delete this update"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </div>

      <Modal
        open={projectForm.open}
        onClose={() => setProjectForm({ open: false, project: null })}
        title="Edit project"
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
        title={taskForm.task ? 'Edit task' : 'Add a task to this project'}
        size="lg"
      >
        <TaskForm
          task={taskForm.task}
          defaults={!taskForm.task ? { projectId: project.id, goalId: project.goalId } : undefined}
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
