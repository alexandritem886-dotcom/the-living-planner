import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive, ArchiveRestore, CalendarClock, Check, Clock, Pencil, Plus, Repeat2, Search,
  SkipForward, Sparkles, Trash2, Undo2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { addDays, formatMediumDate, formatShortDate, formatTime12, makeId, nowIso } from '../lib/dates';
import {
  getRoutineConsistency, getRoutineHistory, getRoutineOccurrence, routineCadenceLabel,
  type RoutineCellStatus,
} from '../lib/routines';
import type { Routine } from '../types';
import { RoutineForm } from '../components/forms/RoutineForm';
import { Button, ConfirmDialog, EmptyState, Modal, PageHeader, ProgressBar } from '../components/ui';

const STATUS_STYLE: Record<RoutineCellStatus, string> = {
  done: 'bg-[var(--accent)]',
  skipped: 'bg-amber-300',
  missed: 'bg-plum-200/80',
  pending: 'bg-white ring-2 ring-inset ring-[var(--accent)]',
  rescheduled: 'bg-lilac-400',
  off: 'bg-plum-100/50',
};

const STATUS_LABEL: Record<RoutineCellStatus, string> = {
  done: 'Done',
  skipped: 'Skipped',
  missed: 'Missed',
  pending: 'Upcoming',
  rescheduled: 'Moved to another day',
  off: 'Not scheduled',
};

function HistoryStrip({ routine }: { routine: Routine }) {
  const { state } = usePlanner();
  const { dateKey: today } = useZonedNow();
  const history = getRoutineHistory(routine, state.routineLogs, state.routineReschedules, today, 28);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-plum-400">
        <span>Last 28 days</span>
        <span>{formatShortDate(history[0].date)} – {formatShortDate(history[history.length - 1].date)}</span>
      </div>
      <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(28,minmax(0,1fr))]">
        {history.map((cell) => (
          <span
            key={cell.date}
            className={`aspect-square rounded-[5px] ${STATUS_STYLE[cell.status]}`}
            title={`${formatMediumDate(cell.date)} · ${STATUS_LABEL[cell.status]}${cell.movedTo ? ` (${formatShortDate(cell.movedTo)})` : ''}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-plum-400">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[var(--accent)]" /> Done</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-300" /> Skipped on purpose</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-lilac-400" /> Moved</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-plum-200/80" /> Not done</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-plum-100/70" /> Off day</span>
      </div>
    </div>
  );
}

export default function Routines() {
  const { state, update, addItem, updateItem, removeItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [formState, setFormState] = useState<{ open: boolean; routine?: Routine | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Routine | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Routine | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(addDays(today, 1));

  const categories = useMemo(() => Array.from(new Set(state.routines.map((r) => r.category))).sort(), [state.routines]);

  const routines = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.routines
      .filter((r) => {
        if (statusFilter === 'active' && r.archived) return false;
        if (statusFilter === 'archived' && !r.archived) return false;
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        if (q && !`${r.title} ${r.description ?? ''} ${r.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const aToday = getRoutineOccurrence(a, today, state.routineLogs, state.routineReschedules).scheduled ? 0 : 1;
        const bToday = getRoutineOccurrence(b, today, state.routineLogs, state.routineReschedules).scheduled ? 0 : 1;
        if (aToday !== bToday) return aToday - bToday;
        return (a.timeOfDay || '99:99').localeCompare(b.timeOfDay || '99:99') || a.title.localeCompare(b.title);
      });
  }, [state.routines, state.routineLogs, state.routineReschedules, query, statusFilter, categoryFilter, today]);

  const activeRoutines = state.routines.filter((r) => !r.archived);
  const todaysRoutines = activeRoutines
    .map((routine) => ({ routine, occ: getRoutineOccurrence(routine, today, state.routineLogs, state.routineReschedules) }))
    .filter(({ occ }) => occ.scheduled && occ.status !== 'rescheduled');
  const doneToday = todaysRoutines.filter(({ occ }) => occ.status === 'done').length;

  const setLog = (routine: Routine, status: 'done' | 'skipped' | null, date = today) => {
    update((prev) => {
      const filtered = prev.routineLogs.filter((l) => !(l.routineId === routine.id && l.date === date));
      return {
        routineLogs: status
          ? [...filtered, { id: makeId('rlog'), routineId: routine.id, date, status, createdAt: nowIso() }]
          : filtered,
      };
    });
    if (status === 'done') toast(`“${routine.title}” marked done — lovely.`);
    else if (status === 'skipped') toast('Skipped on purpose. That is allowed.', 'info');
  };

  const openReschedule = (routine: Routine) => {
    setRescheduleDate(addDays(today, 1));
    setRescheduleTarget(routine);
  };

  const confirmReschedule = () => {
    if (!rescheduleTarget) return;
    if (!rescheduleDate) {
      toast('Choose a new date first.', 'error');
      return;
    }
    if (rescheduleDate === today) {
      toast('Choose a different day to move this routine to.', 'error');
      return;
    }
    const routine = rescheduleTarget;
    update((prev) => {
      const logs = prev.routineLogs.filter((l) => !(l.routineId === routine.id && (l.date === today || l.date === rescheduleDate)));
      const reschedules = prev.routineReschedules.filter(
        (r) => !(r.routineId === routine.id && (r.fromDate === today || r.fromDate === rescheduleDate || r.toDate === rescheduleDate || r.toDate === today)),
      );
      return {
        routineLogs: logs,
        routineReschedules: [...reschedules, { id: makeId('rres'), routineId: routine.id, fromDate: today, toDate: rescheduleDate, createdAt: nowIso() }],
      };
    });
    toast(`Moved to ${formatMediumDate(rescheduleDate)} — no penalty.`);
    setRescheduleTarget(null);
  };

  const undoReschedule = (routine: Routine) => {
    update((prev) => ({
      routineReschedules: prev.routineReschedules.filter((r) => !(r.routineId === routine.id && r.fromDate === today)),
    }));
    toast('Moved back to today', 'info');
  };

  const toggleArchive = (routine: Routine) => {
    updateItem('routines', routine.id, { archived: !routine.archived });
    toast(routine.archived ? `“${routine.title}” is active again` : `“${routine.title}” is resting in your archive`, 'info');
  };

  const deleteRoutine = () => {
    if (!deleteTarget) return;
    update((prev) => ({
      routines: prev.routines.filter((r) => r.id !== deleteTarget.id),
      routineLogs: prev.routineLogs.filter((l) => l.routineId !== deleteTarget.id),
      routineReschedules: prev.routineReschedules.filter((r) => r.routineId !== deleteTarget.id),
    }));
    toast('Routine deleted', 'info');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Gentle consistency"
        title="Routines & Habits"
        description="Flexible rhythms that bend with real life. Skip on purpose, move a day, or rest — nothing here punishes you or breaks a streak."
        actions={<Button onClick={() => setFormState({ open: true, routine: null })}><Plus size={16} /> New routine</Button>}
      />

      <div className="mb-5 grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="hero-panel relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-soft">
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Today’s gentle anchors</p>
              <p className="mt-1 font-display text-3xl font-semibold text-[var(--theme-ink)]">
                {todaysRoutines.length === 0 ? 'A free day' : `${doneToday} of ${todaysRoutines.length} tended`}
              </p>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-plum-600">
                {todaysRoutines.length === 0
                  ? 'No routines are scheduled today. Rest is part of the rhythm too.'
                  : 'Each small return counts. There is no streak to lose here.'}
              </p>
            </div>
            <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-white/75 text-[var(--accent)] shadow-sm">
              <Repeat2 size={26} />
            </span>
          </div>
        </div>
        <div className="card card-pad flex flex-col justify-center">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-plum-600">
            <Sparkles size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span><strong className="font-semibold text-ink">Consistency, not streaks.</strong> Skips are set aside and do not count against you. A missed day is just information — pick the rhythm back up whenever it suits.</span>
          </p>
        </div>
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search routines…"
            className="input input-sm pl-9"
            aria-label="Search routines"
          />
        </div>
        <div className="flex items-center gap-1 rounded-full border border-plum-100 bg-white/70 p-1">
          {(['active', 'archived', 'all'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${statusFilter === status ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}
            >
              {status}
            </button>
          ))}
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input input-sm w-auto min-w-[140px]" aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {routines.length === 0 ? (
        <div className="card">
          {state.routines.length === 0 ? (
            <EmptyState
              icon={Repeat2}
              title="No routines yet"
              description="Start with one small anchor — a morning glass of water, a ten-minute reading review, a wind-down page. You can shape its rhythm however you like."
              action={<Button onClick={() => setFormState({ open: true, routine: null })}><Plus size={15} /> Create your first routine</Button>}
            />
          ) : (
            <EmptyState
              icon={Search}
              title="No routines match these filters"
              description="Try a different search or switch the status and category filters."
              action={<Button variant="soft" onClick={() => { setQuery(''); setStatusFilter('all'); setCategoryFilter('all'); }}>Clear filters</Button>}
            />
          )}
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {routines.map((routine) => {
            const occ = getRoutineOccurrence(routine, today, state.routineLogs, state.routineReschedules);
            const consistency = getRoutineConsistency(routine, state.routineLogs, state.routineReschedules, today, 30);
            const isDone = occ.status === 'done';
            const isSkipped = occ.status === 'skipped';
            const isMoved = occ.status === 'rescheduled';
            const countedDays = consistency.done + consistency.missed;
            return (
              <article key={routine.id} className={`card card-pad ${routine.archived ? 'opacity-80' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-white" style={{ backgroundColor: routine.color }} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-2xl font-semibold leading-tight text-ink">{routine.title}</h3>
                        {routine.archived && <span className="chip chip-soft">Archived</span>}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-plum-500">
                        <span className="chip chip-soft">{routine.category}</span>
                        <span className="inline-flex items-center gap-1"><Repeat2 size={12} /> {routineCadenceLabel(routine)}</span>
                        {routine.timeOfDay && <span className="inline-flex items-center gap-1"><Clock size={12} /> {formatTime12(routine.timeOfDay)}</span>}
                      </div>
                      {routine.description && <p className="mt-2.5 text-sm leading-relaxed text-plum-600">{routine.description}</p>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button type="button" onClick={() => setFormState({ open: true, routine })} className="icon-btn h-8 w-8" aria-label={`Edit ${routine.title}`} title="Edit routine"><Pencil size={14} /></button>
                    <button type="button" onClick={() => toggleArchive(routine)} className="icon-btn h-8 w-8" aria-label={routine.archived ? `Restore ${routine.title}` : `Archive ${routine.title}`} title={routine.archived ? 'Restore routine' : 'Archive routine'}>
                      {routine.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(routine)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${routine.title}`} title="Delete routine"><Trash2 size={14} /></button>
                  </div>
                </div>

                {!routine.archived && (
                  <div className="mt-4 rounded-2xl border border-plum-100/80 bg-plum-50/60 p-3.5">
                    {isMoved ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-plum-700">
                          Moved to {occ.movedTo ? formatMediumDate(occ.movedTo) : 'another day'} — today is free.
                        </p>
                        <Button variant="soft" size="sm" onClick={() => undoReschedule(routine)}><Undo2 size={14} /> Move back to today</Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setLog(routine, isDone ? null : 'done')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                            isDone
                              ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] text-white shadow-sm'
                              : 'border border-plum-200 bg-white/80 text-plum-600 hover:border-[var(--accent)] hover:text-[var(--accent)]'
                          }`}
                          aria-pressed={isDone}
                        >
                          <Check size={14} strokeWidth={2.6} /> {isDone ? 'Done today' : occ.scheduled ? 'Mark done' : 'Done anyway'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLog(routine, isSkipped ? null : 'skipped')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                            isSkipped
                              ? 'border border-amber-300 bg-amber-50 text-amber-700'
                              : 'border border-plum-200 bg-white/80 text-plum-600 hover:border-amber-300 hover:text-amber-700'
                          }`}
                          aria-pressed={isSkipped}
                        >
                          <SkipForward size={14} /> {isSkipped ? 'Skipped on purpose' : 'Skip today'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openReschedule(routine)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-plum-200 bg-white/80 px-3.5 py-2 text-xs font-semibold text-plum-600 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <CalendarClock size={14} /> Reschedule
                        </button>
                        {!occ.scheduled && (
                          <span className="ml-auto text-xs font-medium text-plum-400">Rest day — not scheduled today</span>
                        )}
                        {occ.movedFrom && (
                          <span className="ml-auto text-xs font-medium text-plum-400">Moved here from {formatShortDate(occ.movedFrom)}</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold text-plum-600">
                      30-day consistency
                      <span className="ml-2 font-display text-xl font-semibold text-ink">{consistency.consistency}%</span>
                    </p>
                    <p className="text-[11px] text-plum-400">
                      {consistency.done} done · {consistency.skipped} skipped on purpose · {consistency.missed} not done
                    </p>
                  </div>
                  <ProgressBar value={consistency.consistency} color={routine.color} />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-plum-400">
                    {countedDays === 0
                      ? 'No scheduled days counted yet — your consistency appears here as the rhythm unfolds.'
                      : `${consistency.done} of ${countedDays} scheduled days completed. Days skipped on purpose are not counted against you.`}
                  </p>
                </div>

                <div className="mt-4">
                  <HistoryStrip routine={routine} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={formState.open}
        onClose={() => setFormState({ open: false })}
        title={formState.routine ? 'Edit routine' : 'Create a gentle routine'}
        subtitle="Choose a rhythm that fits — you can always change or pause it."
        size="lg"
      >
        <RoutineForm
          routine={formState.routine}
          onDone={() => setFormState({ open: false })}
          onCancel={() => setFormState({ open: false })}
        />
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Move today’s routine"
        subtitle={rescheduleTarget ? `“${rescheduleTarget.title}” will appear on the new day instead.` : undefined}
        size="sm"
        footer={(
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
            <Button onClick={confirmReschedule}><CalendarClock size={15} /> Move routine</Button>
          </div>
        )}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="label">New date</span>
            <input type="date" value={rescheduleDate} min={addDays(today, 1)} onChange={(e) => setRescheduleDate(e.target.value)} className="input" />
          </label>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 7].map((offset) => {
              const target = addDays(today, offset);
              return (
                <button key={offset} type="button" onClick={() => setRescheduleDate(target)} className={`chip ${rescheduleDate === target ? 'chip-accent' : 'chip-soft'}`}>
                  {offset === 1 ? 'Tomorrow' : offset === 7 ? 'In a week' : formatMediumDate(target)}
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-plum-400">Rescheduling is completely fine — today will simply show as moved, with no penalty.</p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteRoutine}
        title="Delete this routine?"
        description={deleteTarget ? `“${deleteTarget.title}” and all of its completion history will be removed permanently. If you just want a pause, archive it instead.` : ''}
        confirmLabel="Delete permanently"
        danger
      />
    </div>
  );
}
