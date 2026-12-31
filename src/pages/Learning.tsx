import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CheckCircle2, ClipboardList, Clock, ExternalLink, FileText,
  GraduationCap, Layers, Pencil, PlayCircle, Plus, Search, Sparkles, Timer, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  formatMinutes, formatShortDate, lastNDays, makeId, nowIso,
} from '../lib/dates';
import { ATLAS_STATUS_META } from '../data/constants';
import { ACCENT_COLORS } from '../data/constants';
import type { Assignment, LearningResource, StudySession, StudySubject } from '../types';
import {
  Button, ColorPicker, ConfirmDialog, EmptyState, Field, Modal, PageHeader, ProgressBar, StatCard,
} from '../components/ui';

type Tab = 'subjects' | 'resources' | 'sessions' | 'assignments' | 'skills';

const SUBJECT_STATUS: Record<StudySubject['status'], { label: string; className: string }> = {
  planned: { label: 'Planned', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  learning: { label: 'Learning', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  completed: { label: 'Completed', className: 'bg-plum-100 text-plum-700 border-plum-200' },
  paused: { label: 'Resting', className: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const RESOURCE_TYPES: Array<{ value: LearningResource['type']; label: string }> = [
  { value: 'book', label: 'Book' }, { value: 'course', label: 'Course' }, { value: 'video', label: 'Video' },
  { value: 'article', label: 'Article' }, { value: 'podcast', label: 'Podcast' }, { value: 'other', label: 'Other' },
];

const RESOURCE_STATUS: Record<LearningResource['status'], { label: string; className: string }> = {
  to_start: { label: 'To start', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  in_progress: { label: 'In progress', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const ASSIGNMENT_STATUS: Record<Assignment['status'], { label: string; className: string }> = {
  todo: { label: 'To do', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  in_progress: { label: 'In progress', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  submitted: { label: 'Submitted', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  done: { label: 'Done', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const EMPTY_SUBJECT = { id: '', title: '', category: '', description: '', status: 'learning' as StudySubject['status'], progress: 0, color: ACCENT_COLORS[0] };
const EMPTY_RESOURCE = { id: '', title: '', type: 'book' as LearningResource['type'], subjectId: '', url: '', status: 'to_start' as LearningResource['status'], notes: '' };

export default function Learning() {
  const { state, addItem, updateItem, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab: Tab = (['subjects', 'resources', 'sessions', 'assignments', 'skills'] as Tab[]).includes(rawTab as Tab) ? (rawTab as Tab) : 'subjects';
  const query = searchParams.get('q') ?? '';
  const subjectParam = searchParams.get('subject') ?? 'all';
  const [subjectFilter, setSubjectFilter] = useState(subjectParam);
  const [typeFilter, setTypeFilter] = useState('all');

  const [subjectDraft, setSubjectDraft] = useState<typeof EMPTY_SUBJECT | null>(null);
  const [resourceDraft, setResourceDraft] = useState<typeof EMPTY_RESOURCE | null>(null);
  const [sessionDraft, setSessionDraft] = useState<{ id: string; subjectId: string; title: string; date: string; minutes: string; notes: string } | null>(null);
  const [assignmentDraft, setAssignmentDraft] = useState<{ id: string; subjectId: string; title: string; dueDate: string; status: Assignment['status']; notes: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'subject' | 'resource' | 'session' | 'assignment'; id: string; label: string } | null>(null);

  const setParam = (key: string, value: string, fallback = '') => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== fallback) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const categories = useMemo(
    () => Array.from(new Set([...state.subjects.map((s) => s.category), ...state.disciplines.map((d) => d.name)])).sort(),
    [state.subjects, state.disciplines],
  );

  const q = query.trim().toLowerCase();
  const subjectName = (id?: string) => (id ? state.subjects.find((s) => s.id === id)?.title : undefined);
  const subjectColor = (id?: string) => (id ? state.subjects.find((s) => s.id === id)?.color : undefined);

  const filteredSubjects = useMemo(
    () => state.subjects
      .filter((s) => !q || `${s.title} ${s.category} ${s.description ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => a.status.localeCompare(b.status) || a.title.localeCompare(b.title)),
    [state.subjects, q],
  );

  const filteredResources = useMemo(
    () => state.resources
      .filter((r) => {
        if (subjectFilter !== 'all' && (r.subjectId ?? 'none') !== subjectFilter) return false;
        if (typeFilter !== 'all' && r.type !== typeFilter) return false;
        if (q && !`${r.title} ${r.notes ?? ''} ${subjectName(r.subjectId) ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.status.localeCompare(b.status) || b.createdAt.localeCompare(a.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.resources, state.subjects, subjectFilter, typeFilter, q],
  );

  const filteredSessions = useMemo(
    () => state.studySessions
      .filter((s) => {
        if (subjectFilter !== 'all' && (s.subjectId ?? 'none') !== subjectFilter) return false;
        if (q && !`${s.title ?? ''} ${s.notes ?? ''} ${subjectName(s.subjectId) ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.studySessions, state.subjects, subjectFilter, q],
  );

  const filteredAssignments = useMemo(
    () => state.assignments
      .filter((a) => {
        if (subjectFilter !== 'all' && (a.subjectId ?? 'none') !== subjectFilter) return false;
        if (q && !`${a.title} ${a.notes ?? ''} ${subjectName(a.subjectId) ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const doneA = a.status === 'done' || a.status === 'submitted' ? 1 : 0;
        const doneB = b.status === 'done' || b.status === 'submitted' ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31') || b.createdAt.localeCompare(a.createdAt);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.assignments, state.subjects, subjectFilter, q],
  );

  const skills = useMemo(() => state.atlasTopics.filter((t) => t.kind === 'skill'), [state.atlasTopics]);

  const weekDays = useMemo(() => new Set(lastNDays(today, 7)), [today]);
  const weekMinutes = state.studySessions.filter((s) => weekDays.has(s.date)).reduce((sum, s) => sum + s.minutes, 0);
  const totalMinutes = state.studySessions.reduce((sum, s) => sum + s.minutes, 0);
  const resourcesDone = state.resources.filter((r) => r.status === 'completed').length;
  const openAssignments = state.assignments.filter((a) => a.status === 'todo' || a.status === 'in_progress').length;

  const tabs: Array<{ id: Tab; label: string; count: number }> = [
    { id: 'subjects', label: 'Subjects & courses', count: state.subjects.length },
    { id: 'resources', label: 'Resources', count: state.resources.length },
    { id: 'sessions', label: 'Study log', count: state.studySessions.length },
    { id: 'assignments', label: 'Assignments', count: openAssignments },
    { id: 'skills', label: 'Skills', count: skills.length },
  ];

  // Draft savers
  const saveSubject = () => {
    if (!subjectDraft) return;
    if (!subjectDraft.title.trim()) { toast('Give the subject or course a name.', 'error'); return; }
    const payload = {
      title: subjectDraft.title.trim(),
      category: subjectDraft.category.trim() || 'General',
      description: subjectDraft.description.trim() || undefined,
      status: subjectDraft.status,
      progress: subjectDraft.status === 'completed' ? 100 : Math.max(0, Math.min(100, Math.round(subjectDraft.progress))),
      color: subjectDraft.color,
    };
    if (subjectDraft.id) {
      updateItem('subjects', subjectDraft.id, payload);
      toast('Subject updated');
    } else {
      addItem('subjects', { id: makeId('subj'), createdAt: nowIso(), ...payload });
      toast('Subject added');
    }
    setSubjectDraft(null);
  };

  const saveResource = () => {
    if (!resourceDraft) return;
    if (!resourceDraft.title.trim()) { toast('Give the resource a title.', 'error'); return; }
    let url = resourceDraft.url.trim();
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    const payload = {
      title: resourceDraft.title.trim(),
      type: resourceDraft.type,
      subjectId: resourceDraft.subjectId || undefined,
      url: url || undefined,
      status: resourceDraft.status,
      notes: resourceDraft.notes.trim() || undefined,
    };
    if (resourceDraft.id) {
      updateItem('resources', resourceDraft.id, payload);
      toast('Resource updated');
    } else {
      addItem('resources', { id: makeId('res'), createdAt: nowIso(), ...payload });
      toast('Resource added');
    }
    setResourceDraft(null);
  };

  const saveSession = () => {
    if (!sessionDraft) return;
    const minutes = Math.round(Number(sessionDraft.minutes));
    if (!sessionDraft.date) { toast('Choose the date of the session.', 'error'); return; }
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) { toast('Minutes should be between 1 and 1440.', 'error'); return; }
    const payload = {
      subjectId: sessionDraft.subjectId || undefined,
      title: sessionDraft.title.trim() || undefined,
      date: sessionDraft.date,
      minutes,
      notes: sessionDraft.notes.trim() || undefined,
    };
    if (sessionDraft.id) {
      updateItem('studySessions', sessionDraft.id, payload);
      toast('Study session updated');
    } else {
      addItem('studySessions', { id: makeId('sess'), createdAt: nowIso(), ...payload });
      toast('Study session logged — every minute counts');
    }
    setSessionDraft(null);
  };

  const saveAssignment = () => {
    if (!assignmentDraft) return;
    if (!assignmentDraft.title.trim()) { toast('Give the assignment a title.', 'error'); return; }
    const payload = {
      subjectId: assignmentDraft.subjectId || undefined,
      title: assignmentDraft.title.trim(),
      dueDate: assignmentDraft.dueDate || undefined,
      status: assignmentDraft.status,
      notes: assignmentDraft.notes.trim() || undefined,
    };
    if (assignmentDraft.id) {
      updateItem('assignments', assignmentDraft.id, payload);
      toast('Assignment updated');
    } else {
      addItem('assignments', { id: makeId('asg'), createdAt: nowIso(), ...payload });
      toast('Assignment added');
    }
    setAssignmentDraft(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const { kind, id } = deleteTarget;
    if (kind === 'subject') {
      update((prev) => ({
        subjects: prev.subjects.filter((s) => s.id !== id),
        resources: prev.resources.map((r) => (r.subjectId === id ? { ...r, subjectId: undefined } : r)),
        studySessions: prev.studySessions.map((s) => (s.subjectId === id ? { ...s, subjectId: undefined } : s)),
        assignments: prev.assignments.map((a) => (a.subjectId === id ? { ...a, subjectId: undefined } : a)),
      }));
    } else if (kind === 'resource') {
      update((prev) => ({ resources: prev.resources.filter((r) => r.id !== id) }));
    } else if (kind === 'session') {
      update((prev) => ({ studySessions: prev.studySessions.filter((s) => s.id !== id) }));
    } else {
      update((prev) => ({ assignments: prev.assignments.filter((a) => a.id !== id) }));
    }
    toast('Removed', 'info');
  };

  const hasFilters = Boolean(query) || subjectFilter !== 'all' || typeFilter !== 'all';
  const clearFilters = () => {
    setSubjectFilter('all');
    setTypeFilter('all');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    next.delete('subject');
    setSearchParams(next, { replace: true });
  };

  return (
    <div>
      <PageHeader
        eyebrow="A lifelong classroom"
        title="Learning Hub"
        description="Subjects, resources, study sessions and assignments in one calm place — with your practical and theoretical skills gathered from the Atlas."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => setSessionDraft({ id: '', subjectId: subjectFilter !== 'all' && subjectFilter !== 'none' ? subjectFilter : '', title: '', date: today, minutes: '30', notes: '' })}><Timer size={15} /> Log study</Button>
            <Button onClick={() => setSubjectDraft({ ...EMPTY_SUBJECT })}><Plus size={16} /> New subject</Button>
          </div>
        )}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Study this week" value={formatMinutes(weekMinutes)} hint={`${formatMinutes(totalMinutes)} logged all time`} icon={<Clock size={17} />} />
        <StatCard label="Subjects & courses" value={state.subjects.length} hint={`${state.subjects.filter((s) => s.status === 'learning').length} in learning`} icon={<GraduationCap size={17} />} tone="lilac" />
        <StatCard label="Resources finished" value={`${resourcesDone}/${state.resources.length}`} hint="Books, courses & more" icon={<BookOpen size={17} />} tone="green" />
        <StatCard label="Open assignments" value={openAssignments} hint={`${skills.length} skill${skills.length === 1 ? '' : 's'} on the Atlas`} icon={<ClipboardList size={17} />} tone="amber" />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5 rounded-2xl border border-white/80 bg-white/60 p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setParam('tab', t.id, 'subjects')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition sm:text-[13px] ${tab === t.id ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-plum-500 hover:bg-white/70 hover:text-plum-700'}`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${tab === t.id ? 'bg-white/25' : 'bg-plum-100/80'}`}>{t.count}</span>
          </button>
        ))}
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input value={query} onChange={(e) => setParam('q', e.target.value)} placeholder={`Search ${tab === 'skills' ? 'skills on the Atlas' : 'this space'}…`} className="input input-sm pl-9" aria-label="Search learning" disabled={tab === 'skills'} />
        </div>
        {['resources', 'sessions', 'assignments'].includes(tab) && (
          <select value={subjectFilter} onChange={(e) => { setSubjectFilter(e.target.value); setParam('subject', e.target.value, 'all'); }} className="input input-sm w-auto" aria-label="Filter by subject">
            <option value="all">All subjects</option>
            {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            <option value="none">Unassigned</option>
          </select>
        )}
        {tab === 'resources' && (
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by resource type">
            <option value="all">All types</option>
            {RESOURCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        )}
        {hasFilters && <button type="button" onClick={clearFilters} className="link text-xs">Clear filters</button>}
      </div>

      {/* Subjects */}
      {tab === 'subjects' && (
        state.subjects.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={GraduationCap}
              title="What are you learning?"
              description="Add a university course, a language, a self-study path or anything you’re curious about. You can attach resources, sessions and assignments to each subject."
              action={<Button onClick={() => setSubjectDraft({ ...EMPTY_SUBJECT })}><Plus size={15} /> Add your first subject</Button>}
            />
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="card"><EmptyState icon={Search} title="No subjects match your search" description="Try another word or clear the search." action={<Button variant="soft" onClick={clearFilters}>Clear filters</Button>} /></div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {filteredSubjects.map((s) => {
              const meta = SUBJECT_STATUS[s.status];
              const resources = state.resources.filter((r) => r.subjectId === s.id);
              const sessions = state.studySessions.filter((x) => x.subjectId === s.id);
              const minutes = sessions.reduce((sum, x) => sum + x.minutes, 0);
              const openAsg = state.assignments.filter((a) => a.subjectId === s.id && a.status !== 'done' && a.status !== 'submitted').length;
              return (
                <article key={s.id} className="card card-pad relative flex flex-col overflow-hidden">
                  <span className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: s.color }} />
                  <div className="mt-1 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="chip chip-soft">{s.category}</span>
                      <span className={`chip border ${meta.className}`}>{meta.label}</span>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <button type="button" onClick={() => setSubjectDraft({ id: s.id, title: s.title, category: s.category, description: s.description ?? '', status: s.status, progress: s.progress, color: s.color })} className="icon-btn h-8 w-8" aria-label={`Edit ${s.title}`}><Pencil size={14} /></button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'subject', id: s.id, label: s.title })} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${s.title}`}><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <h3 className="mt-2.5 font-display text-2xl font-semibold leading-tight text-ink">{s.title}</h3>
                  {s.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-plum-500">{s.description}</p>}
                  <div className="mt-4 flex-1" />
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-plum-600">Progress</span>
                    <span className="font-display text-2xl font-semibold text-ink">{s.progress}%</span>
                  </div>
                  <ProgressBar value={s.progress} color={s.color} />
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-plum-400">
                    <span>{resources.length} resource{resources.length === 1 ? '' : 's'}</span>
                    <span>{formatMinutes(minutes)} studied</span>
                    {openAsg > 0 && <span>{openAsg} open assignment{openAsg === 1 ? '' : 's'}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-plum-100/70 pt-3">
                    <Button size="sm" variant="soft" onClick={() => setSessionDraft({ id: '', subjectId: s.id, title: '', date: today, minutes: '30', notes: '' })}><Timer size={13} /> Log study</Button>
                    <Button size="sm" variant="ghost" onClick={() => setResourceDraft({ ...EMPTY_RESOURCE, subjectId: s.id })}><Plus size={13} /> Resource</Button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* Resources */}
      {tab === 'resources' && (
        <>
          <div className="mb-3 flex justify-end"><Button size="sm" onClick={() => setResourceDraft({ ...EMPTY_RESOURCE, subjectId: subjectFilter !== 'all' && subjectFilter !== 'none' ? subjectFilter : '' })}><Plus size={14} /> Add resource</Button></div>
          {state.resources.length === 0 ? (
            <div className="card"><EmptyState icon={BookOpen} title="No resources yet" description="Gather the books, courses, videos, articles and podcasts you want to learn from — then mark them off as you go." action={<Button onClick={() => setResourceDraft({ ...EMPTY_RESOURCE })}><Plus size={15} /> Add a resource</Button>} /></div>
          ) : filteredResources.length === 0 ? (
            <div className="card"><EmptyState icon={Search} title="No resources match these filters" description="Try another subject, type or search term." action={<Button variant="soft" onClick={clearFilters}>Clear filters</Button>} /></div>
          ) : (
            <ul className="space-y-2.5">
              {filteredResources.map((r) => {
                const meta = RESOURCE_STATUS[r.status];
                const typeLabel = RESOURCE_TYPES.find((t) => t.value === r.type)?.label ?? r.type;
                return (
                  <li key={r.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><BookOpen size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold leading-snug text-ink">{r.title}</h3>
                        <span className={`chip border ${meta.className}`}>{meta.label}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plum-500">
                        <span>{typeLabel}</span>
                        {r.subjectId && subjectName(r.subjectId) && (
                          <button type="button" onClick={() => { setSubjectFilter(r.subjectId as string); setParam('subject', r.subjectId as string, 'all'); }} className="inline-flex items-center gap-1 font-semibold text-plum-600 hover:text-[var(--accent)]">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: subjectColor(r.subjectId) || 'var(--accent)' }} /> {subjectName(r.subjectId)}
                          </button>
                        )}
                        {r.url && <a href={r.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">Open link <ExternalLink size={11} /></a>}
                      </div>
                      {r.notes && <p className="mt-2 text-sm leading-relaxed text-plum-600">{r.notes}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        value={r.status}
                        onChange={(e) => { updateItem('resources', r.id, { status: e.target.value as LearningResource['status'] }); toast('Resource updated'); }}
                        className="input input-sm w-auto"
                        aria-label={`Status for ${r.title}`}
                      >
                        <option value="to_start">To start</option>
                        <option value="in_progress">In progress</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button type="button" onClick={() => setResourceDraft({ id: r.id, title: r.title, type: r.type, subjectId: r.subjectId ?? '', url: r.url ?? '', status: r.status, notes: r.notes ?? '' })} className="icon-btn h-8 w-8" aria-label={`Edit ${r.title}`}><Pencil size={14} /></button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'resource', id: r.id, label: r.title })} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${r.title}`}><Trash2 size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {/* Study log */}
      {tab === 'sessions' && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-plum-500">{formatMinutes(weekMinutes)} in the last 7 days · {formatMinutes(totalMinutes)} all time</p>
            <Button size="sm" onClick={() => setSessionDraft({ id: '', subjectId: subjectFilter !== 'all' && subjectFilter !== 'none' ? subjectFilter : '', title: '', date: today, minutes: '30', notes: '' })}><Plus size={14} /> Log session</Button>
          </div>
          {state.studySessions.length === 0 ? (
            <div className="card"><EmptyState icon={Timer} title="No study sessions logged yet" description="A session can be five minutes of vocabulary or a two-hour deep dive. Logging it makes your effort visible." action={<Button onClick={() => setSessionDraft({ id: '', subjectId: '', title: '', date: today, minutes: '30', notes: '' })}><Plus size={15} /> Log your first session</Button>} /></div>
          ) : filteredSessions.length === 0 ? (
            <div className="card"><EmptyState icon={Search} title="No sessions match these filters" description="Try another subject or search term." action={<Button variant="soft" onClick={clearFilters}>Clear filters</Button>} /></div>
          ) : (
            <ul className="space-y-2.5">
              {filteredSessions.map((s) => (
                <li key={s.id} className="card flex items-start gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><Timer size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold leading-snug text-ink">{s.title || subjectName(s.subjectId) || 'Study session'}</h3>
                      <span className="chip chip-accent">{formatMinutes(s.minutes)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plum-500">
                      <span>{formatShortDate(s.date)}</span>
                      {s.subjectId && subjectName(s.subjectId) && (
                        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: subjectColor(s.subjectId) || 'var(--accent)' }} /> {subjectName(s.subjectId)}</span>
                      )}
                    </div>
                    {s.notes && <p className="mt-2 text-sm leading-relaxed text-plum-600">{s.notes}</p>}
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button type="button" onClick={() => setSessionDraft({ id: s.id, subjectId: s.subjectId ?? '', title: s.title ?? '', date: s.date, minutes: String(s.minutes), notes: s.notes ?? '' })} className="icon-btn h-8 w-8" aria-label="Edit session"><Pencil size={14} /></button>
                    <button type="button" onClick={() => setDeleteTarget({ kind: 'session', id: s.id, label: s.title || 'this session' })} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label="Delete session"><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* Assignments */}
      {tab === 'assignments' && (
        <>
          <div className="mb-3 flex justify-end"><Button size="sm" onClick={() => setAssignmentDraft({ id: '', subjectId: subjectFilter !== 'all' && subjectFilter !== 'none' ? subjectFilter : '', title: '', dueDate: '', status: 'todo', notes: '' })}><Plus size={14} /> Add assignment</Button></div>
          {state.assignments.length === 0 ? (
            <div className="card"><EmptyState icon={ClipboardList} title="No assignments yet" description="Track essays, problem sets, presentations and submissions here so nothing slips quietly past." action={<Button onClick={() => setAssignmentDraft({ id: '', subjectId: '', title: '', dueDate: '', status: 'todo', notes: '' })}><Plus size={15} /> Add an assignment</Button>} /></div>
          ) : filteredAssignments.length === 0 ? (
            <div className="card"><EmptyState icon={Search} title="No assignments match these filters" description="Try another subject or search term." action={<Button variant="soft" onClick={clearFilters}>Clear filters</Button>} /></div>
          ) : (
            <ul className="space-y-2.5">
              {filteredAssignments.map((a) => {
                const meta = ASSIGNMENT_STATUS[a.status];
                const overdue = a.dueDate && a.dueDate < today && a.status !== 'done' && a.status !== 'submitted';
                return (
                  <li key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><FileText size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-semibold leading-snug ${a.status === 'done' ? 'text-plum-400 line-through' : 'text-ink'}`}>{a.title}</h3>
                        <span className={`chip border ${meta.className}`}>{meta.label}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plum-500">
                        {a.subjectId && subjectName(a.subjectId) && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: subjectColor(a.subjectId) || 'var(--accent)' }} /> {subjectName(a.subjectId)}</span>}
                        {a.dueDate && <span className={overdue ? 'font-semibold text-amber-600' : ''}>Due {formatShortDate(a.dueDate)}{overdue ? ' · past due, still doable' : a.dueDate === today ? ' · today' : ''}</span>}
                      </div>
                      {a.notes && <p className="mt-2 text-sm leading-relaxed text-plum-600">{a.notes}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        value={a.status}
                        onChange={(e) => { updateItem('assignments', a.id, { status: e.target.value as Assignment['status'] }); if (e.target.value === 'done') toast('Assignment done — take a breath.'); }}
                        className="input input-sm w-auto"
                        aria-label={`Status for ${a.title}`}
                      >
                        <option value="todo">To do</option>
                        <option value="in_progress">In progress</option>
                        <option value="submitted">Submitted</option>
                        <option value="done">Done</option>
                      </select>
                      <button type="button" onClick={() => setAssignmentDraft({ id: a.id, subjectId: a.subjectId ?? '', title: a.title, dueDate: a.dueDate ?? '', status: a.status, notes: a.notes ?? '' })} className="icon-btn h-8 w-8" aria-label={`Edit ${a.title}`}><Pencil size={14} /></button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'assignment', id: a.id, label: a.title })} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${a.title}`}><Trash2 size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {/* Skills */}
      {tab === 'skills' && (
        skills.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Sparkles}
              title="No skills on your Atlas yet"
              description="In the Omniversity Atlas, add topics as “Skill” to track practical and theoretical growth separately. Everything you mark as a skill will appear here."
              action={<Link to="/atlas" className="btn btn-primary btn-sm">Open Omniversity Atlas <ArrowRight size={14} /></Link>}
            />
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {skills.map((skill) => {
              const meta = ATLAS_STATUS_META[skill.status];
              const discipline = state.disciplines.find((d) => d.id === skill.disciplineId);
              return (
                <article key={skill.id} className="card card-pad">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="chip chip-soft">{discipline?.name ?? 'Discipline'}</span>
                      <span className={`chip border ${meta.className}`}>{meta.label}</span>
                    </div>
                    <Link to={`/atlas?discipline=${skill.disciplineId}&topic=${skill.id}`} className="link inline-flex items-center gap-1 text-xs">Open <ArrowRight size={12} /></Link>
                  </div>
                  <h3 className="mt-2.5 font-display text-2xl font-semibold leading-tight text-ink">{skill.title}</h3>
                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold text-plum-600"><span>Theory &amp; knowledge</span><span>{skill.theoryProgress}%</span></div>
                      <ProgressBar value={skill.theoryProgress} />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold text-plum-600"><span>Practical application</span><span>{skill.practicalProgress}%</span></div>
                      <ProgressBar value={skill.practicalProgress} color="#5f8a74" />
                    </div>
                  </div>
                  {skill.practicalNotes && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-plum-600">{skill.practicalNotes}</p>}
                </article>
              );
            })}
          </div>
        )
      )}

      {/* Subject modal */}
      <Modal open={Boolean(subjectDraft)} onClose={() => setSubjectDraft(null)} title={subjectDraft?.id ? 'Edit subject or course' : 'Add a subject or course'} size="md">
        {subjectDraft && (
          <div className="space-y-4">
            <Field label="Title" required>
              <input value={subjectDraft.title} onChange={(e) => setSubjectDraft({ ...subjectDraft, title: e.target.value })} className="input" placeholder="e.g. Introduction to International Relations" autoFocus />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category / discipline">
                <input list="learning-categories" value={subjectDraft.category} onChange={(e) => setSubjectDraft({ ...subjectDraft, category: e.target.value })} className="input" placeholder="e.g. Web design, Spanish…" />
                <datalist id="learning-categories">
                  {categories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </Field>
              <Field label="Status">
                <select value={subjectDraft.status} onChange={(e) => setSubjectDraft({ ...subjectDraft, status: e.target.value as StudySubject['status'] })} className="input">
                  <option value="planned">Planned</option>
                  <option value="learning">Learning</option>
                  <option value="completed">Completed</option>
                  <option value="paused">Resting</option>
                </select>
              </Field>
            </div>
            <Field label="Description / notes">
              <textarea value={subjectDraft.description} onChange={(e) => setSubjectDraft({ ...subjectDraft, description: e.target.value })} rows={3} className="input resize-none" placeholder="What does this subject cover? What do you hope to gain?" />
            </Field>
            <Field label={`Progress — ${subjectDraft.status === 'completed' ? 100 : subjectDraft.progress}%`}>
              <input type="range" min={0} max={100} value={subjectDraft.status === 'completed' ? 100 : subjectDraft.progress} disabled={subjectDraft.status === 'completed'} onChange={(e) => setSubjectDraft({ ...subjectDraft, progress: Number(e.target.value) })} className="h-2 w-full cursor-pointer" />
            </Field>
            <Field label="Colour">
              <ColorPicker value={subjectDraft.color} onChange={(color) => setSubjectDraft({ ...subjectDraft, color })} colors={ACCENT_COLORS} />
            </Field>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setSubjectDraft(null)}>Cancel</Button>
              <Button onClick={saveSubject}>{subjectDraft.id ? 'Save changes' : 'Add subject'}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Resource modal */}
      <Modal open={Boolean(resourceDraft)} onClose={() => setResourceDraft(null)} title={resourceDraft?.id ? 'Edit resource' : 'Add a learning resource'} size="md">
        {resourceDraft && (
          <div className="space-y-4">
            <Field label="Title" required>
              <input value={resourceDraft.title} onChange={(e) => setResourceDraft({ ...resourceDraft, title: e.target.value })} className="input" placeholder="Book, course, video, article…" autoFocus />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <select value={resourceDraft.type} onChange={(e) => setResourceDraft({ ...resourceDraft, type: e.target.value as LearningResource['type'] })} className="input">
                  {RESOURCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select value={resourceDraft.status} onChange={(e) => setResourceDraft({ ...resourceDraft, status: e.target.value as LearningResource['status'] })} className="input">
                  <option value="to_start">To start</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </Field>
            </div>
            <Field label="Subject (optional)">
              <select value={resourceDraft.subjectId} onChange={(e) => setResourceDraft({ ...resourceDraft, subjectId: e.target.value })} className="input">
                <option value="">No subject</option>
                {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </Field>
            <Field label="Link (optional)" hint="Links open in a new tab. Must start with http:// or https://.">
              <input value={resourceDraft.url} onChange={(e) => setResourceDraft({ ...resourceDraft, url: e.target.value })} className="input" placeholder="https://…" />
            </Field>
            <Field label="Notes">
              <textarea value={resourceDraft.notes} onChange={(e) => setResourceDraft({ ...resourceDraft, notes: e.target.value })} rows={3} className="input resize-none" placeholder="Why is this useful? Where are you up to?" />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setResourceDraft(null)}>Cancel</Button>
              <Button onClick={saveResource}>{resourceDraft.id ? 'Save changes' : 'Add resource'}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Session modal */}
      <Modal open={Boolean(sessionDraft)} onClose={() => setSessionDraft(null)} title={sessionDraft?.id ? 'Edit study session' : 'Log a study session'} size="md">
        {sessionDraft && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date" required>
                <input type="date" value={sessionDraft.date} onChange={(e) => setSessionDraft({ ...sessionDraft, date: e.target.value })} className="input" />
              </Field>
              <Field label="Minutes" required>
                <input type="number" min={1} max={1440} value={sessionDraft.minutes} onChange={(e) => setSessionDraft({ ...sessionDraft, minutes: e.target.value })} className="input" />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              {[15, 25, 45, 60, 90].map((m) => (
                <button key={m} type="button" onClick={() => setSessionDraft({ ...sessionDraft, minutes: String(m) })} className={`chip ${sessionDraft.minutes === String(m) ? 'chip-accent' : 'chip-soft'}`}>{m} min</button>
              ))}
            </div>
            <Field label="Subject (optional)">
              <select value={sessionDraft.subjectId} onChange={(e) => setSessionDraft({ ...sessionDraft, subjectId: e.target.value })} className="input">
                <option value="">No subject</option>
                {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </Field>
            <Field label="What did you study? (optional)">
              <input value={sessionDraft.title} onChange={(e) => setSessionDraft({ ...sessionDraft, title: e.target.value })} className="input" placeholder="e.g. Chapter 3 + practice exercises" />
            </Field>
            <Field label="Notes">
              <textarea value={sessionDraft.notes} onChange={(e) => setSessionDraft({ ...sessionDraft, notes: e.target.value })} rows={3} className="input resize-none" placeholder="What clicked? What needs another look?" />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setSessionDraft(null)}>Cancel</Button>
              <Button onClick={saveSession}><PlayCircle size={15} /> {sessionDraft.id ? 'Save changes' : 'Log session'}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Assignment modal */}
      <Modal open={Boolean(assignmentDraft)} onClose={() => setAssignmentDraft(null)} title={assignmentDraft?.id ? 'Edit assignment' : 'Add an assignment'} size="md">
        {assignmentDraft && (
          <div className="space-y-4">
            <Field label="Title" required>
              <input value={assignmentDraft.title} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, title: e.target.value })} className="input" placeholder="e.g. Essay on diplomatic history" autoFocus />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Subject (optional)">
                <select value={assignmentDraft.subjectId} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, subjectId: e.target.value })} className="input">
                  <option value="">No subject</option>
                  {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select value={assignmentDraft.status} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, status: e.target.value as Assignment['status'] })} className="input">
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                  <option value="submitted">Submitted</option>
                  <option value="done">Done</option>
                </select>
              </Field>
            </div>
            <Field label="Due date (optional)">
              <input type="date" value={assignmentDraft.dueDate} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, dueDate: e.target.value })} className="input" />
            </Field>
            <Field label="Notes / requirements">
              <textarea value={assignmentDraft.notes} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, notes: e.target.value })} rows={3} className="input resize-none" placeholder="Word count, criteria, questions to ask…" />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setAssignmentDraft(null)}>Cancel</Button>
              <Button onClick={saveAssignment}><CheckCircle2 size={15} /> {assignmentDraft.id ? 'Save changes' : 'Add assignment'}</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Remove this item?"
        description={deleteTarget ? (deleteTarget.kind === 'subject' ? `“${deleteTarget.label}” will be removed. Its resources, sessions and assignments stay in your Learning Hub, simply unlinked.` : `“${deleteTarget.label}” will be removed permanently.`) : ''}
        confirmLabel="Remove"
        danger
      />
    </div>
  );
}
