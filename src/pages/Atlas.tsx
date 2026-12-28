import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Compass, Layers, Link2, Pencil, Plus, Search, Sparkles, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { makeId, nowIso } from '../lib/dates';
import {
  ACCENT_COLORS, ATLAS_KIND_META, ATLAS_STATUS_META,
} from '../data/constants';
import type { AtlasConnection, AtlasTopic, Discipline } from '../types';
import {
  Button, ColorPicker, ConfirmDialog, EmptyState, Field, Modal, PageHeader, ProgressBar, StatCard,
} from '../components/ui';

const KIND_ORDER: Record<AtlasTopic['kind'], number> = { subject: 0, subtopic: 1, skill: 2 };
const EMPTY_TOPIC = {
  id: '', disciplineId: '', parentId: '', title: '', kind: 'subject' as AtlasTopic['kind'],
  status: 'unexplored' as AtlasTopic['status'], theoryProgress: 0, practicalProgress: 0,
  theoryNotes: '', practicalNotes: '', resourceNotes: '',
};

export default function Atlas() {
  const { state, addItem, updateItem, update } = usePlanner();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const disciplineParam = searchParams.get('discipline');
  const topicParam = searchParams.get('topic');
  const [query, setQuery] = useState('');

  const selectedDiscipline = state.disciplines.find((d) => d.id === disciplineParam) ?? state.disciplines[0] ?? null;
  const selectedId = selectedDiscipline?.id ?? '';

  const [disciplineDraft, setDisciplineDraft] = useState<{ id: string; name: string; description: string; color: string } | null>(null);
  const [topicDraft, setTopicDraft] = useState<typeof EMPTY_TOPIC | null>(null);
  const [connectionDraft, setConnectionDraft] = useState<{ fromId: string; toId: string; note: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'discipline' | 'topic' | 'connection'; id: string; label: string; extra?: string } | null>(null);

  const selectDiscipline = (id: string) => {
    setQuery('');
    setSearchParams({ discipline: id }, { replace: true });
  };

  useEffect(() => {
    if (topicParam) {
      const timer = window.setTimeout(() => {
        document.getElementById(`atlas-topic-${topicParam}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [topicParam, selectedId]);

  const allTopicIds = useMemo(() => new Set(state.atlasTopics.map((t) => t.id)), [state.atlasTopics]);
  const disciplineTopics = useMemo(
    () => state.atlasTopics.filter((t) => t.disciplineId === selectedId),
    [state.atlasTopics, selectedId],
  );

  const disciplineStats = useMemo(() => {
    const map = new Map<string, { topics: number; completed: number; skills: number; theory: number; practical: number }>();
    for (const d of state.disciplines) map.set(d.id, { topics: 0, completed: 0, skills: 0, theory: 0, practical: 0 });
    for (const t of state.atlasTopics) {
      const entry = map.get(t.disciplineId);
      if (!entry) continue;
      entry.topics += 1;
      if (t.status === 'completed') entry.completed += 1;
      if (t.kind === 'skill') entry.skills += 1;
      entry.theory += t.theoryProgress;
      entry.practical += t.practicalProgress;
    }
    for (const entry of map.values()) {
      entry.theory = entry.topics ? Math.round(entry.theory / entry.topics) : 0;
      entry.practical = entry.topics ? Math.round(entry.practical / entry.topics) : 0;
    }
    return map;
  }, [state.disciplines, state.atlasTopics]);

  const totals = useMemo(() => ({
    topics: state.atlasTopics.length,
    active: state.atlasTopics.filter((t) => t.status === 'exploring' || t.status === 'studying').length,
    completed: state.atlasTopics.filter((t) => t.status === 'completed').length,
    connections: state.atlasConnections.length,
  }), [state.atlasTopics, state.atlasConnections]);

  const topicById = useMemo(() => new Map(state.atlasTopics.map((t) => [t.id, t])), [state.atlasTopics]);
  const disciplineById = useMemo(() => new Map(state.disciplines.map((d) => [d.id, d])), [state.disciplines]);

  // Search filter within selected discipline (keeps ancestors of matches visible)
  const visibleIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const visible = new Set<string>();
    const byId = new Map(disciplineTopics.map((t) => [t.id, t]));
    for (const t of disciplineTopics) {
      if (`${t.title} ${t.theoryNotes ?? ''} ${t.practicalNotes ?? ''} ${t.resourceNotes ?? ''}`.toLowerCase().includes(q)) {
        let cur: AtlasTopic | undefined = t;
        let guard = 0;
        while (cur && guard < 30) {
          if (visible.has(cur.id)) break;
          visible.add(cur.id);
          cur = cur.parentId ? byId.get(cur.parentId) : undefined;
          guard += 1;
        }
      }
    }
    return visible;
  }, [disciplineTopics, query]);

  const childrenByParent = useMemo(() => {
    const map = new Map<string, AtlasTopic[]>();
    const validIds = new Set(disciplineTopics.map((t) => t.id));
    for (const t of disciplineTopics) {
      if (visibleIds && !visibleIds.has(t.id)) continue;
      const parentKey = t.parentId && validIds.has(t.parentId) ? t.parentId : '__root__';
      const list = map.get(parentKey) ?? [];
      list.push(t);
      map.set(parentKey, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.title.localeCompare(b.title));
    }
    return map;
  }, [disciplineTopics, visibleIds]);

  const disciplineConnections = useMemo(() => {
    const ids = new Set(disciplineTopics.map((t) => t.id));
    return state.atlasConnections
      .filter((c) => ids.has(c.fromId) || ids.has(c.toId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.atlasConnections, disciplineTopics]);

  // Discipline save/delete
  const saveDiscipline = () => {
    if (!disciplineDraft) return;
    const name = disciplineDraft.name.trim();
    if (!name) { toast('Give the discipline a name.', 'error'); return; }
    if (state.disciplines.some((d) => d.id !== disciplineDraft.id && d.name.toLowerCase() === name.toLowerCase())) {
      toast('You already have a discipline with that name.', 'error');
      return;
    }
    const payload = { name, description: disciplineDraft.description.trim() || undefined, color: disciplineDraft.color };
    if (disciplineDraft.id) {
      updateItem('disciplines', disciplineDraft.id, payload);
      toast('Discipline updated');
      setDisciplineDraft(null);
    } else {
      const id = makeId('disc');
      addItem('disciplines', { id, createdAt: nowIso(), ...payload });
      toast('Discipline added to your Atlas');
      setDisciplineDraft(null);
      setSearchParams({ discipline: id }, { replace: true });
    }
  };

  const openNewDiscipline = () => setDisciplineDraft({ id: '', name: '', description: '', color: ACCENT_COLORS[state.disciplines.length % ACCENT_COLORS.length] });

  // Topic save/delete
  const openNewTopic = (parent?: AtlasTopic) => {
    if (!selectedId) return;
    setTopicDraft({
      ...EMPTY_TOPIC,
      disciplineId: selectedId,
      parentId: parent?.id ?? '',
      kind: parent ? 'subtopic' : 'subject',
    });
  };

  const openEditTopic = (t: AtlasTopic) => {
    setTopicDraft({
      id: t.id, disciplineId: t.disciplineId, parentId: t.parentId ?? '', title: t.title, kind: t.kind, status: t.status,
      theoryProgress: t.theoryProgress, practicalProgress: t.practicalProgress,
      theoryNotes: t.theoryNotes ?? '', practicalNotes: t.practicalNotes ?? '', resourceNotes: t.resourceNotes ?? '',
    });
  };

  const saveTopic = () => {
    if (!topicDraft) return;
    const title = topicDraft.title.trim();
    if (!title) { toast('Give the topic a name.', 'error'); return; }
    if (!topicDraft.disciplineId) { toast('Choose a discipline.', 'error'); return; }
    const payload = {
      disciplineId: topicDraft.disciplineId,
      parentId: topicDraft.parentId || undefined,
      title,
      kind: topicDraft.kind,
      status: topicDraft.status,
      theoryProgress: topicDraft.status === 'completed' ? 100 : Math.max(0, Math.min(100, Math.round(topicDraft.theoryProgress))),
      practicalProgress: topicDraft.status === 'completed' ? 100 : Math.max(0, Math.min(100, Math.round(topicDraft.practicalProgress))),
      theoryNotes: topicDraft.theoryNotes.trim() || undefined,
      practicalNotes: topicDraft.practicalNotes.trim() || undefined,
      resourceNotes: topicDraft.resourceNotes.trim() || undefined,
      updatedAt: nowIso(),
    };
    if (topicDraft.id) {
      updateItem('atlasTopics', topicDraft.id, payload);
      toast('Topic updated');
    } else {
      addItem('atlasTopics', { id: makeId('topic'), createdAt: nowIso(), ...payload });
      toast('Added to the Atlas');
    }
    setTopicDraft(null);
  };

  const quickStatus = (t: AtlasTopic, status: AtlasTopic['status']) => {
    updateItem('atlasTopics', t.id, {
      status,
      ...(status === 'completed' ? { theoryProgress: 100, practicalProgress: 100 } : {}),
      updatedAt: nowIso(),
    });
    if (status === 'completed') toast(`“${t.title}” marked completed — a new frontier explored.`);
  };

  const parentOptions = topicDraft
    ? state.atlasTopics.filter((t) => t.disciplineId === topicDraft.disciplineId && t.id !== topicDraft.id)
    : [];

  // Connections save/delete
  const openNewConnection = () => {
    if (!selectedId || disciplineTopics.length === 0) {
      toast('Add at least one topic before creating a connection.', 'info');
      return;
    }
    setConnectionDraft({ fromId: '', toId: '', note: '' });
  };

  const saveConnection = () => {
    if (!connectionDraft) return;
    const { fromId, toId, note } = connectionDraft;
    if (!fromId || !toId) { toast('Choose two topics to connect.', 'error'); return; }
    if (fromId === toId) { toast('Choose two different topics.', 'error'); return; }
    if (!allTopicIds.has(fromId) || !allTopicIds.has(toId)) { toast('One of those topics no longer exists.', 'error'); return; }
    const exists = state.atlasConnections.some((c) => (c.fromId === fromId && c.toId === toId) || (c.fromId === toId && c.toId === fromId));
    if (exists) { toast('Those two topics are already connected.', 'info'); return; }
    addItem('atlasConnections', { id: makeId('conn'), fromId, toId, note: note.trim() || undefined, createdAt: nowIso() });
    toast('Connection woven');
    setConnectionDraft(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const { kind, id } = deleteTarget;
    if (kind === 'discipline') {
      const topicIds = new Set(state.atlasTopics.filter((t) => t.disciplineId === id).map((t) => t.id));
      update((prev) => ({
        disciplines: prev.disciplines.filter((d) => d.id !== id),
        atlasTopics: prev.atlasTopics.filter((t) => t.disciplineId !== id),
        atlasConnections: prev.atlasConnections.filter((c) => !topicIds.has(c.fromId) && !topicIds.has(c.toId)),
      }));
      toast('Discipline removed', 'info');
    } else if (kind === 'topic') {
      const toRemove = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const t of state.atlasTopics) {
          if (t.parentId && toRemove.has(t.parentId) && !toRemove.has(t.id)) {
            toRemove.add(t.id);
            changed = true;
          }
        }
      }
      update((prev) => ({
        atlasTopics: prev.atlasTopics.filter((t) => !toRemove.has(t.id)),
        atlasConnections: prev.atlasConnections.filter((c) => !toRemove.has(c.fromId) && !toRemove.has(c.toId)),
      }));
      toast('Topic removed', 'info');
    } else {
      update((prev) => ({ atlasConnections: prev.atlasConnections.filter((c) => c.id !== id) }));
      toast('Connection removed', 'info');
    }
  };

  const stats = selectedDiscipline ? disciplineStats.get(selectedDiscipline.id) : undefined;

  const renderTopic = (topic: AtlasTopic, depth: number): ReactElement => {
    const children = childrenByParent.get(topic.id) ?? [];
    const statusMeta = ATLAS_STATUS_META[topic.status];
    const kindMeta = ATLAS_KIND_META[topic.kind];
    const highlighted = topicParam === topic.id;
    return (
      <div key={topic.id} id={`atlas-topic-${topic.id}`}>
        <article className={`rounded-2xl border bg-white/75 p-4 shadow-sm transition ${highlighted ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]' : 'border-plum-100/80'}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span className={`mt-0.5 shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${kindMeta.badge}`}>{kindMeta.label}</span>
              <div className="min-w-0">
                <h4 className={`leading-snug text-ink ${depth === 0 ? 'font-display text-xl font-semibold' : 'text-sm font-semibold'}`}>{topic.title}</h4>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className={`chip border ${statusMeta.className}`}><span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} /> {statusMeta.label}</span>
                  <select
                    value={topic.status}
                    onChange={(e) => quickStatus(topic, e.target.value as AtlasTopic['status'])}
                    className="rounded-full border border-plum-100 bg-white/80 px-2 py-1 text-[11px] font-semibold text-plum-600 outline-none"
                    aria-label={`Status for ${topic.title}`}
                  >
                    <option value="unexplored">Unexplored</option>
                    <option value="exploring">Exploring</option>
                    <option value="studying">Studying</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1">
              <button type="button" onClick={() => openNewTopic(topic)} className="btn btn-ghost btn-sm px-2.5"><Plus size={13} /> Subtopic</button>
              <button type="button" onClick={() => openEditTopic(topic)} className="icon-btn h-8 w-8" aria-label={`Edit ${topic.title}`}><Pencil size={14} /></button>
              <button
                type="button"
                onClick={() => setDeleteTarget({ kind: 'topic', id: topic.id, label: topic.title, extra: children.length > 0 ? 'Any nested subtopics and connected links will also be removed.' : 'Any connections to this topic will also be removed.' })}
                className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Delete ${topic.title}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-plum-600"><span>Theoretical understanding</span><span>{topic.theoryProgress}%</span></div>
              <ProgressBar value={topic.theoryProgress} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-plum-600"><span>Practical application</span><span>{topic.practicalProgress}%</span></div>
              <ProgressBar value={topic.practicalProgress} color="#5f8a74" />
            </div>
          </div>

          {(topic.theoryNotes || topic.practicalNotes || topic.resourceNotes) && (
            <div className="mt-3 grid gap-2 text-xs leading-relaxed text-plum-600 sm:grid-cols-3">
              {topic.theoryNotes && <p className="rounded-xl bg-plum-50/70 px-3 py-2"><span className="font-bold text-plum-500">Theory · </span>{topic.theoryNotes}</p>}
              {topic.practicalNotes && <p className="rounded-xl bg-plum-50/70 px-3 py-2"><span className="font-bold text-plum-500">Practice · </span>{topic.practicalNotes}</p>}
              {topic.resourceNotes && <p className="rounded-xl bg-plum-50/70 px-3 py-2"><span className="font-bold text-plum-500">Resources · </span>{topic.resourceNotes}</p>}
            </div>
          )}
        </article>

        {children.length > 0 && (
          <div className="ml-4 mt-3 space-y-3 border-l-2 border-plum-100 pl-4 sm:ml-6 sm:pl-5">
            {children.map((child) => renderTopic(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const roots = childrenByParent.get('__root__') ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="A map of everything you’re curious about"
        title="Omniversity Atlas"
        description="Broad disciplines, nested subjects, subtopics and skills — with theory and practice tracked separately, and connections woven between them. Add as many interests as you like."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={openNewDiscipline}><Plus size={15} /> New discipline</Button>
            <Button onClick={() => openNewTopic()} disabled={!selectedDiscipline}><Plus size={16} /> New topic</Button>
          </div>
        )}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Disciplines" value={state.disciplines.length} hint="Your broad areas of curiosity" icon={<Compass size={17} />} />
        <StatCard label="Topics & skills" value={totals.topics} hint={`${totals.active} actively exploring or studying`} icon={<Layers size={17} />} tone="lilac" />
        <StatCard label="Completed" value={totals.completed} hint="Explored from end to end" icon={<Sparkles size={17} />} tone="green" />
        <StatCard label="Connections" value={totals.connections} hint="Bridges between ideas" icon={<Link2 size={17} />} tone="amber" />
      </div>

      {state.disciplines.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Compass}
            title="Your Atlas is a blank map"
            description="Begin with a discipline — University, French, IT, Diplomacy, or anything that calls to you — then add subjects, subtopics and skills beneath it."
            action={<Button onClick={openNewDiscipline}><Plus size={15} /> Add your first discipline</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* Discipline rail */}
          <aside className="card h-fit min-w-0 p-3 lg:sticky lg:top-[86px]">
            <p className="eyebrow px-2 pb-2 pt-1">Disciplines</p>
            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {state.disciplines.map((d) => {
                const st = disciplineStats.get(d.id);
                const active = d.id === selectedId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDiscipline(d.id)}
                    className={`min-w-[170px] shrink-0 rounded-2xl border px-3 py-2.5 text-left transition lg:min-w-0 lg:w-full ${
                      active ? 'border-transparent bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] shadow-sm' : 'border-transparent hover:bg-plum-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className={`truncate text-sm font-semibold ${active ? 'text-[var(--theme-ink)]' : 'text-plum-700'}`}>{d.name}</span>
                      <span className="ml-auto shrink-0 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-plum-500">{st?.topics ?? 0}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1"><ProgressBar value={st?.theory ?? 0} color={d.color} /></div>
                      <span className="text-[10px] font-bold text-plum-400">{st?.theory ?? 0}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={openNewDiscipline}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-plum-200 py-2.5 text-xs font-semibold text-plum-500 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Plus size={14} /> Add a discipline
            </button>
          </aside>

          {/* Selected discipline */}
          <div className="min-w-0 space-y-5">
            {selectedDiscipline && (
              <>
                <section className="card card-pad relative overflow-hidden">
                  <span className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: selectedDiscipline.color }} />
                  <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <p className="eyebrow">Discipline</p>
                      <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight text-ink">{selectedDiscipline.name}</h2>
                      {selectedDiscipline.description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-plum-500">{selectedDiscipline.description}</p>}
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-plum-600">
                        <span>{stats?.topics ?? 0} topic{stats?.topics === 1 ? '' : 's'}</span>
                        <span>{stats?.completed ?? 0} completed</span>
                        <span>{stats?.skills ?? 0} skill{stats?.skills === 1 ? '' : 's'}</span>
                        <span className="text-plum-400">Avg. theory {stats?.theory ?? 0}% · practical {stats?.practical ?? 0}%</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button size="sm" variant="soft" onClick={() => openNewTopic()}><Plus size={14} /> Add topic</Button>
                      <Button size="sm" variant="ghost" onClick={() => setDisciplineDraft({ id: selectedDiscipline.id, name: selectedDiscipline.name, description: selectedDiscipline.description ?? '', color: selectedDiscipline.color })}><Pencil size={14} /> Edit</Button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'discipline', id: selectedDiscipline.id, label: selectedDiscipline.name, extra: 'All topics, subtopics and connections inside it will also be removed.' })}
                        className="icon-btn h-9 w-9 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete discipline ${selectedDiscipline.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-semibold text-plum-600"><span>Average theoretical understanding</span><span>{stats?.theory ?? 0}%</span></div>
                      <ProgressBar value={stats?.theory ?? 0} color={selectedDiscipline.color} />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-semibold text-plum-600"><span>Average practical application</span><span>{stats?.practical ?? 0}%</span></div>
                      <ProgressBar value={stats?.practical ?? 0} color="#5f8a74" />
                    </div>
                  </div>
                </section>

                <div className="relative">
                  <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Search inside ${selectedDiscipline.name}…`}
                    className="input input-sm pl-9"
                    aria-label={`Search topics in ${selectedDiscipline.name}`}
                  />
                </div>

                {disciplineTopics.length === 0 ? (
                  <div className="card">
                    <EmptyState
                      icon={Layers}
                      title={`${selectedDiscipline.name} is ready to be explored`}
                      description="Add a subject, subtopic or skill. You can nest subtopics as deeply as you like, and track theory and practice separately."
                      action={<Button onClick={() => openNewTopic()}><Plus size={15} /> Add the first topic</Button>}
                    />
                  </div>
                ) : roots.length === 0 ? (
                  <div className="card">
                    <EmptyState
                      icon={Search}
                      title="Nothing matches that search"
                      description="Try a different word, or clear the search to see the whole discipline again."
                      action={<Button variant="soft" onClick={() => setQuery('')}>Clear search</Button>}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">{roots.map((t) => renderTopic(t, 0))}</div>
                )}

                {/* Connections */}
                <section className="card card-pad">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="eyebrow">Everything is connected</p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Connections &amp; bridges</h2>
                      <p className="mt-1 text-xs leading-relaxed text-plum-500">Link ideas to each other — across the same discipline or between different ones. A connection shows in both disciplines.</p>
                    </div>
                    <Button size="sm" variant="soft" onClick={openNewConnection}><Link2 size={14} /> Add connection</Button>
                  </div>
                  {disciplineConnections.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-4 text-sm leading-relaxed text-plum-500">
                      No connections touch this discipline yet. Notice how a topic here relates to something else you’re learning? Weave a link between them.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {disciplineConnections.map((c) => {
                        const from = topicById.get(c.fromId);
                        const to = topicById.get(c.toId);
                        if (!from || !to) return null;
                        const fromDisc = disciplineById.get(from.disciplineId);
                        const toDisc = disciplineById.get(to.disciplineId);
                        return (
                          <li key={c.id} className="flex items-start gap-3 rounded-2xl border border-plum-100/80 bg-white/70 px-3.5 py-3">
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"><Link2 size={15} /></span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold leading-snug text-ink">
                                {from.title} <span className="font-normal text-plum-400">↔</span> {to.title}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-plum-400">
                                {fromDisc?.name ?? 'Unknown'} {from.disciplineId !== to.disciplineId ? `→ ${toDisc?.name ?? 'Unknown'}` : ''}
                              </p>
                              {c.note && <p className="mt-1.5 text-sm leading-relaxed text-plum-600">{c.note}</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'connection', id: c.id, label: `${from.title} ↔ ${to.title}` })}
                              className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete connection between ${from.title} and ${to.title}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {/* Discipline modal */}
      <Modal open={Boolean(disciplineDraft)} onClose={() => setDisciplineDraft(null)} title={disciplineDraft?.id ? 'Edit discipline' : 'Add a discipline'} size="md">
        {disciplineDraft && (
          <div className="space-y-4">
            <Field label="Name" required>
              <input value={disciplineDraft.name} onChange={(e) => setDisciplineDraft({ ...disciplineDraft, name: e.target.value })} className="input" placeholder="e.g. Astronomy, Philosophy, Public Health…" autoFocus maxLength={60} />
            </Field>
            <Field label="Short description">
              <textarea value={disciplineDraft.description} onChange={(e) => setDisciplineDraft({ ...disciplineDraft, description: e.target.value })} rows={3} className="input resize-none" placeholder="What lives inside this discipline for you?" />
            </Field>
            <Field label="Colour">
              <ColorPicker value={disciplineDraft.color} onChange={(color) => setDisciplineDraft({ ...disciplineDraft, color })} colors={ACCENT_COLORS} />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setDisciplineDraft(null)}>Cancel</Button>
              <Button onClick={saveDiscipline}>{disciplineDraft.id ? 'Save changes' : 'Add discipline'}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Topic modal */}
      <Modal open={Boolean(topicDraft)} onClose={() => setTopicDraft(null)} title={topicDraft?.id ? 'Edit Atlas topic' : 'Add to the Atlas'} subtitle="Track what you understand and what you can do as two separate journeys." size="lg">
        {topicDraft && (
          <div className="space-y-4">
            <Field label="Title" required>
              <input value={topicDraft.title} onChange={(e) => setTopicDraft({ ...topicDraft, title: e.target.value })} className="input" placeholder="e.g. Negotiation tactics, French subjunctive, SQL joins…" autoFocus />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Discipline">
                <select value={topicDraft.disciplineId} onChange={(e) => setTopicDraft({ ...topicDraft, disciplineId: e.target.value, parentId: '' })} className="input">
                  {state.disciplines.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
              <Field label="Nested under (optional)">
                <select value={topicDraft.parentId} onChange={(e) => setTopicDraft({ ...topicDraft, parentId: e.target.value })} className="input">
                  <option value="">Top level in this discipline</option>
                  {parentOptions.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="What is it?">
                <select value={topicDraft.kind} onChange={(e) => setTopicDraft({ ...topicDraft, kind: e.target.value as AtlasTopic['kind'] })} className="input">
                  <option value="subject">Subject</option>
                  <option value="subtopic">Subtopic</option>
                  <option value="skill">Skill</option>
                </select>
              </Field>
              <Field label="Status">
                <select value={topicDraft.status} onChange={(e) => setTopicDraft({ ...topicDraft, status: e.target.value as AtlasTopic['status'] })} className="input">
                  <option value="unexplored">Unexplored</option>
                  <option value="exploring">Exploring</option>
                  <option value="studying">Studying</option>
                  <option value="completed">Completed</option>
                </select>
              </Field>
            </div>
            {topicDraft.status === 'completed' && (
              <p className="rounded-2xl bg-[var(--accent-2-soft)] px-4 py-2.5 text-xs font-medium text-[var(--theme-ink)]">Completed topics are saved at 100% for both theory and practice.</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Theoretical understanding — ${topicDraft.status === 'completed' ? 100 : topicDraft.theoryProgress}%`}>
                <input type="range" min={0} max={100} value={topicDraft.status === 'completed' ? 100 : topicDraft.theoryProgress} disabled={topicDraft.status === 'completed'} onChange={(e) => setTopicDraft({ ...topicDraft, theoryProgress: Number(e.target.value) })} className="h-2 w-full cursor-pointer" />
              </Field>
              <Field label={`Practical application — ${topicDraft.status === 'completed' ? 100 : topicDraft.practicalProgress}%`}>
                <input type="range" min={0} max={100} value={topicDraft.status === 'completed' ? 100 : topicDraft.practicalProgress} disabled={topicDraft.status === 'completed'} onChange={(e) => setTopicDraft({ ...topicDraft, practicalProgress: Number(e.target.value) })} className="h-2 w-full cursor-pointer" />
              </Field>
            </div>
            <Field label="Theory notes">
              <textarea value={topicDraft.theoryNotes} onChange={(e) => setTopicDraft({ ...topicDraft, theoryNotes: e.target.value })} rows={2} className="input resize-none" placeholder="Key ideas, definitions, frameworks you understand…" />
            </Field>
            <Field label="Practical notes">
              <textarea value={topicDraft.practicalNotes} onChange={(e) => setTopicDraft({ ...topicDraft, practicalNotes: e.target.value })} rows={2} className="input resize-none" placeholder="What can you actually do? Where have you applied it?" />
            </Field>
            <Field label="Resources & next steps">
              <textarea value={topicDraft.resourceNotes} onChange={(e) => setTopicDraft({ ...topicDraft, resourceNotes: e.target.value })} rows={2} className="input resize-none" placeholder="Books, links, exercises, people to ask…" />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setTopicDraft(null)}>Cancel</Button>
              <Button onClick={saveTopic}>{topicDraft.id ? 'Save changes' : 'Add to Atlas'}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Connection modal */}
      <Modal open={Boolean(connectionDraft)} onClose={() => setConnectionDraft(null)} title="Weave a connection" subtitle="Bridge two topics — within one discipline or across several." size="md">
        {connectionDraft && (
          <div className="space-y-4">
            <Field label="From topic" required>
              <select value={connectionDraft.fromId} onChange={(e) => setConnectionDraft({ ...connectionDraft, fromId: e.target.value })} className="input">
                <option value="">Choose a topic…</option>
                {state.disciplines.map((d) => {
                  const topics = state.atlasTopics.filter((t) => t.disciplineId === d.id);
                  if (topics.length === 0) return null;
                  return (
                    <optgroup key={d.id} label={d.name}>
                      {topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </Field>
            <Field label="To topic" required>
              <select value={connectionDraft.toId} onChange={(e) => setConnectionDraft({ ...connectionDraft, toId: e.target.value })} className="input">
                <option value="">Choose a topic…</option>
                {state.disciplines.map((d) => {
                  const topics = state.atlasTopics.filter((t) => t.disciplineId === d.id);
                  if (topics.length === 0) return null;
                  return (
                    <optgroup key={d.id} label={d.name}>
                      {topics.map((t) => <option key={t.id} value={t.id} disabled={t.id === connectionDraft.fromId}>{t.title}</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </Field>
            <Field label="How are they connected? (optional)">
              <textarea value={connectionDraft.note} onChange={(e) => setConnectionDraft({ ...connectionDraft, note: e.target.value })} rows={3} className="input resize-none" placeholder="e.g. Both rely on reading incentives and anticipating the other side…" />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setConnectionDraft(null)}>Cancel</Button>
              <Button onClick={saveConnection}><Link2 size={15} /> Connect topics</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === 'discipline' ? 'Delete this discipline?' : deleteTarget?.kind === 'topic' ? 'Delete this topic?' : 'Remove this connection?'}
        description={deleteTarget ? `“${deleteTarget.label}” will be removed permanently. ${deleteTarget.extra ?? ''}`.trim() : ''}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
