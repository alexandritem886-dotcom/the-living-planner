import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award, CalendarDays, Download, ExternalLink, FileText, FolderKanban, Image as ImageIcon,
  Paperclip, Pencil, Plus, Repeat2, Search, Sparkles, Target, Trash2, Upload, X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useSync } from '../context/SyncContext';
import { useZonedNow } from '../lib/hooks';
import {
  formatMediumDate, formatMonthYear, formatShortDate, keyParts, makeId, monthKey, nowIso,
} from '../lib/dates';
import { uploadProofAttachment } from '../lib/supabase';
import { PROOF_CATEGORIES } from '../data/constants';
import type { ProofAttachment, ProofEntry } from '../types';
import {
  Button, ConfirmDialog, EmptyState, Field, Modal, PageHeader, StatCard,
} from '../components/ui';

const MAX_FILE_BYTES = 750 * 1024;
const MAX_ATTACHMENTS = 4;
const ALLOWED_HINT = 'Images, PDF, text, Word, PowerPoint or Excel files up to 750 KB each.';

function fileIsAllowed(file: File): boolean {
  if (file.type.startsWith('image/') || file.type === 'application/pdf' || file.type.startsWith('text/')) return true;
  if (/\.(docx?|pptx?|xlsx?|csv|md)$/i.test(file.name)) return true;
  return false;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function ProofForm({ entry, onDone, onCancel }: { entry?: ProofEntry | null; onDone: () => void; onCancel: () => void }) {
  const { state, addItem, updateItem } = usePlanner();
  const { session } = useSync();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(entry?.title ?? '');
  const [description, setDescription] = useState(entry?.description ?? '');
  const [date, setDate] = useState(entry?.date ?? today);
  const [category, setCategory] = useState(entry?.category ?? 'Academic');
  const [goalId, setGoalId] = useState(entry?.goalId ?? '');
  const [projectId, setProjectId] = useState(entry?.projectId ?? '');
  const [routineId, setRoutineId] = useState(entry?.routineId ?? '');
  const [attachments, setAttachments] = useState<ProofAttachment[]>(entry?.attachments ?? []);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);

  const categories = Array.from(new Set([...PROOF_CATEGORIES, ...(entry?.category ? [entry.category] : [])]));

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setReading(true);
    const next = [...attachments];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_ATTACHMENTS) {
        toast(`You can attach up to ${MAX_ATTACHMENTS} files per accomplishment.`, 'error');
        break;
      }
      if (!fileIsAllowed(file)) {
        toast(`“${file.name}” is not a supported file type. ${ALLOWED_HINT}`, 'error');
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast(`“${file.name}” is ${Math.round(file.size / 1024)} KB — please keep attachments under 750 KB for reliable local saving.`, 'error');
        continue;
      }
      try {
        const dataUrl = await readAsDataUrl(file);
        next.push({ id: makeId('att'), name: file.name, type: file.type || 'application/octet-stream', size: file.size, dataUrl });
      } catch {
        toast(`Could not read “${file.name}”.`, 'error');
      }
    }
    setAttachments(next);
    setReading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const submit = async () => {
    if (!title.trim()) { toast('Give this accomplishment a title.', 'error'); return; }
    if (!date) { toast('Choose a date.', 'error'); return; }
    setSaving(true);
    let finalAttachments = attachments;
    if (session) {
      finalAttachments = await Promise.all(attachments.map(async (att) => {
        if (!att.dataUrl) return att;
        const path = await uploadProofAttachment(att);
        return path ? { ...att, storagePath: path } : att;
      }));
    }
    const payload = {
      title: title.trim(),
      description: description.trim(),
      date,
      category: category.trim() || 'Other',
      goalId: goalId || undefined,
      projectId: projectId || undefined,
      routineId: routineId || undefined,
      attachments: finalAttachments,
    };
    if (entry) {
      updateItem('proof', entry.id, payload);
      toast('Proof log entry updated');
    } else {
      addItem('proof', { id: makeId('proof'), createdAt: nowIso(), ...payload });
      toast('Logged — this is worth remembering.');
    }
    setSaving(false);
    onDone();
  };

  return (
    <div className="space-y-4">
      <Field label="What did you accomplish?" required>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="e.g. Delivered my first conference presentation" autoFocus maxLength={160} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Story, notes & evidence">
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="input resize-none leading-relaxed" placeholder="What did you do? What did it take? How did it feel? Future-you will love reading this back." />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Linked goal (optional)">
          <select value={goalId} onChange={(e) => setGoalId(e.target.value)} className="input input-sm">
            <option value="">No goal</option>
            {state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
        <Field label="Linked project (optional)">
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="input input-sm">
            <option value="">No project</option>
            {state.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field label="Linked routine (optional)">
          <select value={routineId} onChange={(e) => setRoutineId(e.target.value)} className="input input-sm">
            <option value="">No routine</option>
            {state.routines.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </Field>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="label mb-0">Supporting files</span>
          <span className="text-[11px] font-medium text-plum-400">{attachments.length}/{MAX_ATTACHMENTS} attached</span>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,application/pdf,text/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.md"
          onChange={(e) => { void handleFiles(e.target.files); }}
          className="sr-only"
          id="proof-file-input"
        />
        <label
          htmlFor="proof-file-input"
          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center transition ${attachments.length >= MAX_ATTACHMENTS ? 'cursor-not-allowed border-plum-200 opacity-60' : 'border-plum-300 bg-plum-50/50 hover:border-[var(--accent)] hover:bg-[var(--accent-2-soft)]'}`}
        >
          <Upload size={18} className="text-[var(--accent)]" />
          <span className="text-sm font-semibold text-plum-600">{reading ? 'Reading files…' : 'Choose files to attach'}</span>
          <span className="text-[11px] leading-relaxed text-plum-400">{ALLOWED_HINT} Files are saved locally; when cloud sync is connected they are also uploaded to your private storage bucket.</span>
        </label>
        {attachments.length > 0 && (
          <ul className="mt-3 space-y-2">
            {attachments.map((att) => (
              <li key={att.id} className="flex items-center gap-2.5 rounded-2xl border border-plum-100/80 bg-white/70 px-3 py-2">
                {att.type.startsWith('image/') && att.dataUrl ? (
                  <img src={att.dataUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"><FileText size={15} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink">{att.name}</p>
                  <p className="text-[10px] text-plum-400">{Math.max(1, Math.round(att.size / 1024))} KB{att.storagePath ? ' · uploaded to cloud' : ''}</p>
                </div>
                <button type="button" onClick={() => setAttachments(attachments.filter((a) => a.id !== att.id))} className="rounded-full p-1.5 text-plum-300 transition hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${att.name}`}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => { void submit(); }} disabled={saving || reading}><Sparkles size={15} /> {saving ? 'Saving…' : entry ? 'Save changes' : 'Log this accomplishment'}</Button>
      </div>
    </div>
  );
}

export default function Proof() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [goalFilter, setGoalFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [routineFilter, setRoutineFilter] = useState('all');
  const [formState, setFormState] = useState<{ open: boolean; entry?: ProofEntry | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<ProofEntry | null>(null);

  const setQuery = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value); else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const categories = useMemo(() => Array.from(new Set(state.proof.map((p) => p.category))).sort(), [state.proof]);
  const months = useMemo(() => Array.from(new Set(state.proof.map((p) => monthKey(p.date)))).sort().reverse(), [state.proof]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.proof
      .filter((entry) => {
        if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
        if (monthFilter !== 'all' && monthKey(entry.date) !== monthFilter) return false;
        if (goalFilter !== 'all' && entry.goalId !== goalFilter) return false;
        if (projectFilter !== 'all' && entry.projectId !== projectFilter) return false;
        if (routineFilter !== 'all' && entry.routineId !== routineFilter) return false;
        if (q && !`${entry.title} ${entry.description} ${entry.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.proof, query, categoryFilter, monthFilter, goalFilter, projectFilter, routineFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, ProofEntry[]>();
    for (const entry of filtered) {
      const key = monthKey(entry.date);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const thisYear = state.proof.filter((p) => p.date.startsWith(`${today.slice(0, 4)}-`)).length;
  const linkedCount = state.proof.filter((p) => p.goalId || p.projectId || p.routineId).length;
  const withFiles = state.proof.filter((p) => p.attachments.length > 0).length;
  const hasFilters = Boolean(query) || categoryFilter !== 'all' || monthFilter !== 'all' || goalFilter !== 'all' || projectFilter !== 'all' || routineFilter !== 'all';

  const clearFilters = () => {
    setCategoryFilter('all');
    setMonthFilter('all');
    setGoalFilter('all');
    setProjectFilter('all');
    setRoutineFilter('all');
    setQuery('');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    update((prev) => ({ proof: prev.proof.filter((p) => p.id !== deleteTarget.id) }));
    toast('Proof log entry deleted', 'info');
  };

  const goalName = (id?: string) => (id ? state.goals.find((g) => g.id === id)?.title : undefined);
  const project = (id?: string) => (id ? state.projects.find((p) => p.id === id) : undefined);
  const routineName = (id?: string) => (id ? state.routines.find((r) => r.id === id)?.title : undefined);

  return (
    <div>
      <PageHeader
        eyebrow="Evidence of how far you’ve come"
        title="Proof Log"
        description="A shelf of accomplishments — certificates, brave moments, finished projects — with notes, supporting files and links to the goals, projects and routines behind them."
        actions={<Button onClick={() => setFormState({ open: true, entry: null })}><Plus size={16} /> Log a win</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Accomplishments logged" value={state.proof.length} hint="Worth remembering" icon={<Award size={17} />} />
        <StatCard label="This year" value={thisYear} hint="Proof from the current year" icon={<CalendarDays size={17} />} tone="accent" />
        <StatCard label="Linked to something bigger" value={linkedCount} hint="Goals, projects or routines" icon={<Target size={17} />} tone="sage" />
        <StatCard label="With keepsakes attached" value={withFiles} hint="Files & images saved" icon={<Paperclip size={17} />} tone="gold" />
      </div>

      <div className="card mb-5 grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="relative sm:col-span-2 lg:col-span-3 xl:col-span-2">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search accomplishments…" className="input input-sm pl-9" aria-label="Search proof log" />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input input-sm" aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="input input-sm" aria-label="Browse by month">
          <option value="all">All months</option>
          {months.map((m) => <option key={m} value={m}>{formatMonthYear(m)}</option>)}
        </select>
        <select value={goalFilter} onChange={(e) => setGoalFilter(e.target.value)} className="input input-sm" aria-label="Filter by linked goal">
          <option value="all">Any goal link</option>
          {state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="input input-sm" aria-label="Filter by linked project">
          <option value="all">Any project link</option>
          {state.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <select value={routineFilter} onChange={(e) => setRoutineFilter(e.target.value)} className="input input-sm sm:col-span-2 lg:col-span-1 xl:col-span-1" aria-label="Filter by linked routine">
          <option value="all">Any routine link</option>
          {state.routines.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
        {hasFilters && (
          <div className="sm:col-span-2 lg:col-span-3 xl:col-span-6 xl:-mt-1">
            <button type="button" onClick={clearFilters} className="link text-xs">Clear all filters</button>
          </div>
        )}
      </div>

      {state.proof.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Award}
            title="Your proof shelf is waiting"
            description="Finished a tough assignment? Sent an important email? Spoke up in class? Log it here with a note or a photo. On hard days, this page will remind you of who you are."
            action={<Button onClick={() => setFormState({ open: true, entry: null })}><Plus size={15} /> Log your first accomplishment</Button>}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="No accomplishments match these filters"
            description="Try another month, category or search term — your other entries are still here."
            action={<Button variant="soft" onClick={clearFilters}>Clear filters</Button>}
          />
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([month, entries]) => (
            <section key={month}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="font-display text-2xl font-semibold text-ink">{formatMonthYear(month)}</h2>
                <span className="h-px flex-1 bg-plum-200/70" />
                <span className="text-xs font-semibold text-plum-400">{entries.length} {entries.length === 1 ? 'accomplishment' : 'accomplishments'}</span>
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                {entries.map((entry) => {
                  const linkedGoal = goalName(entry.goalId);
                  const linkedProject = project(entry.projectId);
                  const linkedRoutine = routineName(entry.routineId);
                  return (
                    <article key={entry.id} className="card card-pad">
                      <div className="flex items-start gap-3.5">
                        <div className="flex w-12 shrink-0 flex-col items-center rounded-2xl bg-gradient-to-b from-[var(--accent-soft)] to-[var(--accent-2-soft)] px-1 py-2 text-[var(--accent)]">
                          <Award size={18} />
                          <span className="mt-1 font-display text-lg font-bold leading-none">{keyParts(entry.date).day}</span>
                          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide">{formatShortDate(entry.date).split(' ')[0]}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="chip chip-soft">{entry.category}</span>
                            <span className="text-[11px] font-medium text-plum-400">{formatMediumDate(entry.date)}</span>
                          </div>
                          <h3 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-ink">{entry.title}</h3>
                          {entry.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-plum-700">{entry.description}</p>}
                        </div>
                        <div className="flex shrink-0 gap-0.5">
                          <button type="button" onClick={() => setFormState({ open: true, entry })} className="icon-btn h-8 w-8" aria-label={`Edit ${entry.title}`}><Pencil size={14} /></button>
                          <button type="button" onClick={() => setDeleteTarget(entry)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${entry.title}`}><Trash2 size={14} /></button>
                        </div>
                      </div>

                      {(linkedGoal || linkedProject || linkedRoutine) && (
                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          {linkedGoal && (
                            <Link to={`/goals?open=${entry.goalId}`} className="chip chip-accent transition hover:brightness-95"><Target size={11} /> {linkedGoal}</Link>
                          )}
                          {linkedProject && (
                            <Link to={`/projects/${linkedProject.id}`} className="chip chip-soft transition hover:border-plum-300"><FolderKanban size={11} /> {linkedProject.title}</Link>
                          )}
                          {linkedRoutine && (
                            <Link to="/routines" className="chip chip-soft transition hover:border-plum-300"><Repeat2 size={11} /> {linkedRoutine}</Link>
                          )}
                        </div>
                      )}

                      {entry.attachments.length > 0 && (
                        <div className="mt-4 border-t border-plum-100/70 pt-3">
                          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-plum-400"><Paperclip size={12} /> Keepsakes</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {entry.attachments.map((att) => (
                              <div key={att.id} className="flex items-center gap-2.5 rounded-2xl border border-plum-100/80 bg-white/70 px-3 py-2">
                                {att.type.startsWith('image/') && att.dataUrl ? (
                                  <a href={att.dataUrl} target="_blank" rel="noreferrer noopener" className="shrink-0">
                                    <img src={att.dataUrl} alt={att.name} className="h-11 w-11 rounded-lg object-cover" />
                                  </a>
                                ) : (
                                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                                    {att.type.startsWith('image/') ? <ImageIcon size={17} /> : <FileText size={17} />}
                                  </span>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-ink">{att.name}</p>
                                  <p className="text-[10px] text-plum-400">{Math.max(1, Math.round(att.size / 1024))} KB{att.storagePath ? ' · in cloud storage' : ' · on this device'}</p>
                                </div>
                                {att.dataUrl && (
                                  <a href={att.dataUrl} target="_blank" rel="noreferrer noopener" download={att.name} className="icon-btn h-8 w-8" aria-label={`Download ${att.name}`} title="Open / download">
                                    <Download size={14} />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                          {entry.attachments.some((a) => a.storagePath) && (
                            <p className="mt-2 inline-flex items-center gap-1 text-[10px] text-plum-400"><ExternalLink size={10} /> Also uploaded to your private Supabase bucket when cloud sync is connected.</p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={formState.open}
        onClose={() => setFormState({ open: false, entry: null })}
        title={formState.entry ? 'Edit accomplishment' : 'Log an accomplishment'}
        subtitle={formState.entry ? undefined : 'Big or small — if it mattered to you, it belongs here.'}
        size="lg"
      >
        <ProofForm
          entry={formState.entry}
          onDone={() => setFormState({ open: false, entry: null })}
          onCancel={() => setFormState({ open: false, entry: null })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete this accomplishment?"
        description={deleteTarget ? `“${deleteTarget.title}” and its attachments will be removed from your Proof Log.` : ''}
        confirmLabel="Delete entry"
        danger
      />
    </div>
  );
}
