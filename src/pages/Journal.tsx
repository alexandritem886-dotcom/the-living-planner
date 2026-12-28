import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen, CalendarDays, Lock, Pencil, Plus, Search, Sparkles, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  formatMediumDate, formatMonthYear, formatShortDate, keyParts, monthKey, relativeDayLabel,
} from '../lib/dates';
import { JOURNAL_TYPES, MOODS, MOOD_MAP } from '../data/constants';
import type { JournalEntry } from '../types';
import { JournalForm } from '../components/forms/JournalForm';
import { Button, ConfirmDialog, EmptyState, Modal, PageHeader, StatCard } from '../components/ui';

const TYPE_MAP = Object.fromEntries(JOURNAL_TYPES.map((t) => [t.value, t]));

export default function Journal() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';

  const [typeFilter, setTypeFilter] = useState('all');
  const [moodFilter, setMoodFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [privacyFilter, setPrivacyFilter] = useState<'all' | 'private' | 'shared'>('all');
  const [formState, setFormState] = useState<{ open: boolean; entry?: JournalEntry | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<JournalEntry | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const setQuery = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value); else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const allTags = useMemo(() => Array.from(new Set(state.journal.flatMap((j) => j.tags))).sort(), [state.journal]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.journal
      .filter((entry) => {
        if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
        if (moodFilter !== 'all' && entry.mood !== moodFilter) return false;
        if (tagFilter !== 'all' && !entry.tags.includes(tagFilter)) return false;
        if (privacyFilter === 'private' && !entry.isPrivate) return false;
        if (privacyFilter === 'shared' && entry.isPrivate) return false;
        if (q && !`${entry.title} ${entry.content} ${entry.tags.join(' ')}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.journal, query, typeFilter, moodFilter, tagFilter, privacyFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of filtered) {
      const key = monthKey(entry.date);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const thisMonth = state.journal.filter((j) => monthKey(j.date) === monthKey(today)).length;
  const privateCount = state.journal.filter((j) => j.isPrivate).length;
  const distinctDays = new Set(state.journal.map((j) => j.date)).size;
  const hasFilters = Boolean(query) || typeFilter !== 'all' || moodFilter !== 'all' || tagFilter !== 'all' || privacyFilter !== 'all';

  const clearFilters = () => {
    setTypeFilter('all');
    setMoodFilter('all');
    setTagFilter('all');
    setPrivacyFilter('all');
    setQuery('');
  };

  const openNew = () => setFormState({ open: true, entry: null });
  const openEdit = (entry: JournalEntry) => setFormState({ open: true, entry });

  const confirmDelete = () => {
    if (!deleteTarget) return;
    update((prev) => ({ journal: prev.journal.filter((j) => j.id !== deleteTarget.id) }));
    toast('Journal entry deleted', 'info');
  };

  return (
    <div>
      <PageHeader
        eyebrow="A quiet room for your thoughts"
        title="Journal"
        description="Reflections, ideas, dreams and small gratitudes. Dated entries stay searchable and private notes are never included in cloud sync."
        actions={<Button onClick={openNew}><Plus size={16} /> New entry</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Entries kept" value={state.journal.length} hint="Every page counts" icon={<BookOpen size={17} />} />
        <StatCard label="Written this month" value={thisMonth} hint={formatMonthYear(monthKey(today))} icon={<CalendarDays size={17} />} tone="lilac" />
        <StatCard label="Days with a reflection" value={distinctDays} hint="Not a streak — just memories" icon={<Sparkles size={17} />} tone="green" />
        <StatCard label="Private entries" value={privateCount} hint="Kept on this device, never synced" icon={<Lock size={17} />} tone="amber" />
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-3.5 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-0 flex-1 lg:min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles, words, tags…" className="input input-sm pl-9" aria-label="Search journal" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by entry type">
          <option value="all">All types</option>
          {JOURNAL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
        </select>
        <select value={moodFilter} onChange={(e) => setMoodFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by mood">
          <option value="all">Any mood</option>
          {MOODS.map((m) => <option key={m.value} value={m.value}>{m.emoji} {m.label}</option>)}
        </select>
        <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="input input-sm w-auto" aria-label="Filter by tag">
          <option value="all">All tags</option>
          {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
        <select value={privacyFilter} onChange={(e) => setPrivacyFilter(e.target.value as typeof privacyFilter)} className="input input-sm w-auto" aria-label="Filter by privacy">
          <option value="all">Private &amp; shared</option>
          <option value="private">Private only</option>
          <option value="shared">Syncable only</option>
        </select>
        {hasFilters && <button type="button" onClick={clearFilters} className="link text-xs">Clear filters</button>}
      </div>

      {state.journal.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="Your journal begins with a single line"
            description="How did today feel? What are you thinking about? Write as little or as much as you like — entries are dated, searchable and saved on this device."
            action={<Button onClick={openNew}><Plus size={15} /> Write your first entry</Button>}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="No entries match these filters"
            description="Try another word, mood or tag — or clear the filters to see all your pages."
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
                <span className="text-xs font-semibold text-plum-400">{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                {entries.map((entry) => {
                  const typeMeta = TYPE_MAP[entry.type];
                  const moodMeta = entry.mood ? MOOD_MAP[entry.mood] : undefined;
                  const expanded = expandedId === entry.id;
                  const long = entry.content.length > 320;
                  return (
                    <article key={entry.id} className="card card-pad relative flex flex-col">
                      <div className="flex items-start gap-3.5">
                        <div className="flex w-12 shrink-0 flex-col items-center rounded-2xl bg-[var(--accent-soft)] px-1 py-2 text-[var(--accent)]">
                          <span className="font-display text-2xl font-bold leading-none">{keyParts(entry.date).day}</span>
                          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide">{formatShortDate(entry.date).split(' ')[0]}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="chip chip-soft">{typeMeta?.emoji} {typeMeta?.label ?? entry.type}</span>
                            {moodMeta && <span className="chip chip-soft">{moodMeta.emoji} {moodMeta.label}</span>}
                            {entry.isPrivate && <span className="chip border border-plum-200 bg-white/70 text-plum-500"><Lock size={10} /> Private</span>}
                          </div>
                          <h3 className="mt-2 font-display text-2xl font-semibold leading-tight text-ink">{entry.title}</h3>
                          <p className="mt-0.5 text-[11px] font-medium text-plum-400">{relativeDayLabel(entry.date, today)} · {formatMediumDate(entry.date)}</p>
                        </div>
                        <div className="flex shrink-0 gap-0.5">
                          <button type="button" onClick={() => openEdit(entry)} className="icon-btn h-8 w-8" aria-label={`Edit ${entry.title}`}><Pencil size={14} /></button>
                          <button type="button" onClick={() => setDeleteTarget(entry)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${entry.title}`}><Trash2 size={14} /></button>
                        </div>
                      </div>

                      <div className="mt-3.5 flex-1">
                        <p className={`whitespace-pre-wrap text-sm leading-relaxed text-plum-700 ${!expanded && long ? 'line-clamp-5' : ''}`}>{entry.content}</p>
                        {long && (
                          <button type="button" onClick={() => setExpandedId(expanded ? null : entry.id)} className="link mt-2 text-xs">
                            {expanded ? 'Show less' : 'Read the whole entry'}
                          </button>
                        )}
                      </div>

                      {entry.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {entry.tags.map((tag) => (
                            <button key={tag} type="button" onClick={() => setTagFilter(tag)} className="rounded-full bg-plum-50 px-2.5 py-1 text-[11px] font-semibold text-plum-500 transition hover:bg-plum-100">
                              #{tag}
                            </button>
                          ))}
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
        title={formState.entry ? 'Edit journal entry' : 'New journal entry'}
        subtitle={formState.entry ? undefined : 'No one is grading this. Write like nobody’s reading.'}
        size="lg"
      >
        <JournalForm
          entry={formState.entry}
          defaultDate={today}
          onDone={() => setFormState({ open: false, entry: null })}
          onCancel={() => setFormState({ open: false, entry: null })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete this journal entry?"
        description={deleteTarget ? `“${deleteTarget.title}” from ${formatMediumDate(deleteTarget.date)} will be removed permanently.` : ''}
        confirmLabel="Delete entry"
        danger
      />
    </div>
  );
}
