import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock, ListTodo, MapPin, Pencil, Plus, Repeat2, Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  addDays, addMonthsToKey, formatDateKey, formatLongDate, formatMediumDate, formatMonthYear,
  formatShortDate, formatTime12, formatTimeRange, getMonthGrid, isValidDateKey, keyParts,
  monthKey, relativeDayLabel, weekDates, weekStartKey, weekdayIndex, WEEKDAYS_SHORT,
} from '../lib/dates';
import { getRoutineOccurrence } from '../lib/routines';
import type { PlannerEvent } from '../types';
import { EventForm } from '../components/forms/EventForm';
import { Button, ConfirmDialog, EmptyState, Modal, PageHeader } from '../components/ui';

type ViewMode = 'month' | 'week' | 'agenda';

const CATEGORY_COLOR: Record<string, string> = {
  University: '#8a6cc4',
  Study: '#5574b8',
  Class: '#c56b93',
  Personal: '#5f8a74',
  Health: '#3f8b7c',
  Social: '#cc7d5e',
  Career: '#a87324',
  Rest: '#9670c9',
  'Time block': '#596a99',
};

export function eventColor(event: PlannerEvent): string {
  return event.color || CATEGORY_COLOR[event.category] || 'var(--accent)';
}

export default function CalendarPage() {
  const { state, update, updateItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramDate = searchParams.get('date');
  const anchor = paramDate && isValidDateKey(paramDate) ? paramDate : today;
  const [view, setView] = useState<ViewMode>('month');
  const [dayModal, setDayModal] = useState<string | null>(null);
  const [eventModal, setEventModal] = useState<{ open: boolean; event?: PlannerEvent | null; date: string }>({ open: false, date: today });
  const [deleteTarget, setDeleteTarget] = useState<PlannerEvent | null>(null);

  const weekStartsOn = state.settings.weekStartsOn;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, PlannerEvent[]>();
    for (const event of state.events) {
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
    }
    return map;
  }, [state.events]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const task of state.tasks) {
      if (task.done || !task.dueDate || task.dueDate < today) continue;
      map.set(task.dueDate, (map.get(task.dueDate) ?? 0) + 1);
    }
    return map;
  }, [state.tasks, today]);

  const setAnchor = (dateKey: string) => {
    setSearchParams({ date: dateKey }, { replace: true });
  };

  const step = (dir: number) => {
    if (view === 'month') setAnchor(addMonthsToKey(anchor, dir));
    else if (view === 'week') setAnchor(addDays(anchor, dir * 7));
    else setAnchor(addDays(anchor, dir * 30));
  };

  const monthGrid = useMemo(() => {
    const { year, month } = keyParts(anchor);
    return getMonthGrid(year, month - 1, weekStartsOn);
  }, [anchor, weekStartsOn]);

  const weekDays = useMemo(() => {
    const start = weekStartKey(anchor, weekStartsOn);
    return weekDates(start);
  }, [anchor, weekStartsOn]);

  const periodLabel = useMemo(() => {
    if (view === 'month') return formatMonthYear(monthKey(anchor));
    if (view === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      const sameYear = start.slice(0, 4) === today.slice(0, 4) && end.slice(0, 4) === today.slice(0, 4);
      return `${formatDateKey(start, { month: 'short', day: 'numeric' })} – ${formatDateKey(end, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}`;
    }
    return `From ${formatLongDate(anchor)}`;
  }, [view, anchor, weekDays, today]);

  const weekdayOrder = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);
  const anchorMonth = keyParts(anchor).month;

  const agendaDates = useMemo(() => {
    const end = addDays(anchor, 59);
    return Array.from(eventsByDate.keys())
      .filter((d) => d >= anchor && d <= end)
      .sort();
  }, [eventsByDate, anchor]);

  const saveEvent = () => {
    setEventModal({ open: false, event: null, date: eventModal.date });
  };

  const deleteEvent = () => {
    if (!deleteTarget) return;
    update((prev) => ({ events: prev.events.filter((e) => e.id !== deleteTarget.id) }));
    toast('Event removed', 'info');
  };

  const openDay = (dateKey: string) => {
    setDayModal(dateKey);
  };

  const dayEvents = dayModal ? eventsByDate.get(dayModal) ?? [] : [];
  const dayTasks = dayModal ? state.tasks.filter((t) => !t.done && t.dueDate === dayModal) : [];
  const dayRoutines = dayModal
    ? state.routines
        .filter((r) => !r.archived)
        .map((routine) => ({ routine, occ: getRoutineOccurrence(routine, dayModal, state.routineLogs, state.routineReschedules) }))
        .filter(({ occ }) => occ.scheduled && occ.status !== 'rescheduled')
    : [];

  return (
    <div>
      <PageHeader
        eyebrow="Time, gently held"
        title="Calendar"
        description="Events, classes and time blocks across every month and year. Pick any day to see its shape."
        actions={<Button onClick={() => setEventModal({ open: true, event: null, date: anchor })}><Plus size={16} /> Add event</Button>}
      />

      <div className="card mb-5 flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => step(-1)} className="icon-btn h-9 w-9" aria-label={`Previous ${view}`}><ChevronLeft size={18} /></button>
            <Button variant="soft" size="sm" onClick={() => setAnchor(today)}>Today</Button>
            <button type="button" onClick={() => step(1)} className="icon-btn h-9 w-9" aria-label={`Next ${view}`}><ChevronRight size={18} /></button>
            <h2 className="ml-1 font-display text-2xl font-semibold leading-tight text-ink sm:text-[28px]">{periodLabel}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-full border border-plum-100 bg-white/70 p-1">
              {(['month', 'week', 'agenda'] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${view === mode ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-plum-500 hover:text-plum-700'}`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <input
              type="date"
              value={anchor}
              onChange={(e) => { if (e.target.value && isValidDateKey(e.target.value)) setAnchor(e.target.value); }}
              className="input input-sm w-[148px] rounded-full"
              aria-label="Jump to date"
            />
          </div>
        </div>
      </div>

      {view === 'month' && (
        <div className="card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-plum-100 bg-plum-50/80">
            {weekdayOrder.map((wd) => (
              <div key={wd} className="px-1 py-2.5 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-plum-500 sm:text-xs">
                <span className="sm:hidden">{WEEKDAYS_SHORT[wd].slice(0, 1)}</span>
                <span className="hidden sm:inline">{WEEKDAYS_SHORT[wd]}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px bg-plum-100/80">
            {monthGrid.map((dateKey) => {
              const dayEventsList = eventsByDate.get(dateKey) ?? [];
              const isCurrentMonth = keyParts(dateKey).month === anchorMonth;
              const isToday = dateKey === today;
              const weekend = [0, 6].includes(weekdayIndex(dateKey));
              const dueCount = tasksByDate.get(dateKey) ?? 0;
              return (
                <div
                  key={dateKey}
                  role="button"
                  tabIndex={0}
                  onClick={() => openDay(dateKey)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDay(dateKey); } }}
                  className={`group min-h-[94px] cursor-pointer p-1.5 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:min-h-[124px] sm:p-2 ${
                    isCurrentMonth ? (weekend ? 'bg-[#fdf8fa]' : 'bg-white/85') : 'bg-plum-50/40'
                  } hover:bg-[var(--accent-2-soft)]`}
                  aria-label={`Open ${formatLongDate(dateKey)}`}
                >
                  <div className="mb-1 flex items-center justify-between sm:mb-1.5">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold sm:h-7 sm:w-7 sm:text-xs ${
                      isToday ? 'bg-[var(--accent)] text-white shadow-sm' : isCurrentMonth ? 'text-plum-700' : 'text-plum-300'
                    }`}>
                      {keyParts(dateKey).day}
                    </span>
                    <span className="flex items-center gap-1">
                      {dueCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-plum-100/80 px-1.5 py-0.5 text-[9px] font-bold text-plum-600" title={`${dueCount} task${dueCount > 1 ? 's' : ''} due`}>
                          <ListTodo size={9} /> {dueCount}
                        </span>
                      )}
                      <span className="hidden h-5 w-5 items-center justify-center rounded-full text-plum-300 opacity-0 transition group-hover:opacity-100 sm:flex">
                        <Plus size={13} />
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEventsList.slice(0, 2).map((event) => (
                      <button
                        key={event.id}
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setEventModal({ open: true, event, date: event.date }); }}
                        className="flex w-full items-center gap-1 rounded-lg px-1.5 py-1 text-left text-[10px] font-semibold leading-tight transition hover:brightness-95 sm:text-[11px]"
                        style={{ backgroundColor: `${eventColor(event)}1c`, color: '#4a2b3e' }}
                        title={`${event.title} · ${formatTimeRange(event.startTime, event.endTime)}`}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: eventColor(event) }} />
                        {event.startTime && <span className="hidden shrink-0 tabular-nums text-plum-500 md:inline">{formatTime12(event.startTime).replace(':00', '').replace(' ', '')}</span>}
                        <span className="truncate">{event.title}</span>
                      </button>
                    ))}
                    {dayEventsList.length > 2 && (
                      <p className="px-1.5 text-[10px] font-semibold text-plum-400">+{dayEventsList.length - 2} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="card overflow-x-auto">
          <div className="min-w-[820px]">
            <div className="grid grid-cols-7 border-b border-plum-100 bg-plum-50/70">
              {weekDays.map((dateKey) => {
                const isToday = dateKey === today;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => openDay(dateKey)}
                    className={`flex flex-col items-center gap-0.5 border-r border-plum-100/70 px-2 py-3 last:border-r-0 transition hover:bg-white/70 ${isToday ? 'bg-[var(--accent-2-soft)]' : ''}`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-plum-400">{WEEKDAYS_SHORT[weekdayIndex(dateKey)]}</span>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full font-display text-xl font-semibold ${isToday ? 'bg-[var(--accent)] text-white' : 'text-plum-700'}`}>
                      {keyParts(dateKey).day}
                    </span>
                    <span className="text-[10px] font-medium text-plum-400">{formatDateKey(dateKey, { month: 'short' })}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-7">
              {weekDays.map((dateKey) => {
                const list = eventsByDate.get(dateKey) ?? [];
                const dueCount = tasksByDate.get(dateKey) ?? 0;
                return (
                  <div key={dateKey} className={`min-h-[330px] border-r border-plum-100/70 p-2 last:border-r-0 ${dateKey === today ? 'bg-[var(--accent-2-soft)]/35' : ''}`}>
                    <div className="space-y-1.5">
                      {list.map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => setEventModal({ open: true, event, date: event.date })}
                          className="block w-full rounded-xl border border-white/80 bg-white/85 p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                          style={{ borderLeft: `4px solid ${eventColor(event)}` }}
                        >
                          <p className="text-[10px] font-bold text-plum-500">{event.startTime ? formatTime12(event.startTime) : 'Anytime'}</p>
                          <p className="mt-0.5 text-xs font-semibold leading-snug text-ink">{event.title}</p>
                          <p className="mt-1 truncate text-[10px] text-plum-400">{event.category}</p>
                        </button>
                      ))}
                    </div>
                    {dueCount > 0 && (
                      <button type="button" onClick={() => openDay(dateKey)} className="mt-2 inline-flex items-center gap-1 rounded-full bg-plum-100/80 px-2 py-1 text-[10px] font-semibold text-plum-600">
                        <ListTodo size={10} /> {dueCount} task{dueCount > 1 ? 's' : ''} due
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEventModal({ open: true, event: null, date: dateKey })}
                      className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-plum-200 py-1.5 text-[10px] font-semibold text-plum-400 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {view === 'agenda' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-plum-500">Events and time blocks from {formatMediumDate(anchor)} through {formatMediumDate(addDays(anchor, 59))}.</p>
            <Button variant="soft" size="sm" onClick={() => setEventModal({ open: true, event: null, date: anchor })}><Plus size={14} /> Add on {formatShortDate(anchor)}</Button>
          </div>
          {agendaDates.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={CalendarDays}
                title="Nothing scheduled in these 60 days"
                description="A wide-open stretch. Add an event, a lecture or a time block whenever you are ready."
                action={<Button size="sm" onClick={() => setEventModal({ open: true, event: null, date: anchor })}><Plus size={14} /> Add event</Button>}
              />
            </div>
          ) : (
            agendaDates.map((dateKey) => (
              <section key={dateKey} className="card card-pad">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="font-display text-2xl font-semibold text-ink">{relativeDayLabel(dateKey, today)}</h3>
                    <span className="text-xs font-medium text-plum-400">{formatLongDate(dateKey)}</span>
                  </div>
                  <button type="button" onClick={() => openDay(dateKey)} className="link text-xs">View day <ArrowRight size={12} className="inline" /></button>
                </div>
                <ul className="space-y-2">
                  {(eventsByDate.get(dateKey) ?? []).map((event) => (
                    <li key={event.id} className="flex items-start gap-3 rounded-2xl border border-white/80 bg-white/70 px-3.5 py-3" style={{ borderLeft: `4px solid ${eventColor(event)}` }}>
                      <div className="w-[92px] shrink-0 text-xs font-bold text-plum-700">{event.startTime ? formatTime12(event.startTime) : 'Anytime'}</div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug text-ink">{event.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plum-500">
                          <span>{event.category}</span>
                          {event.startTime && <span className="inline-flex items-center gap-1"><Clock size={12} /> {formatTimeRange(event.startTime, event.endTime)}</span>}
                          {event.location && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {event.location}</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button type="button" onClick={() => setEventModal({ open: true, event, date: event.date })} className="icon-btn h-8 w-8" aria-label={`Edit ${event.title}`}><Pencil size={14} /></button>
                        <button type="button" onClick={() => setDeleteTarget(event)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${event.title}`}><Trash2 size={14} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      )}

      {/* Selected-day detail */}
      <Modal
        open={Boolean(dayModal)}
        onClose={() => setDayModal(null)}
        title={dayModal ? formatLongDate(dayModal) : ''}
        subtitle={dayModal ? relativeDayLabel(dayModal, today) : undefined}
        size="lg"
        footer={dayModal ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to={`/daily?date=${dayModal}`} onClick={() => setDayModal(null)} className="btn btn-soft btn-sm">Open in Daily Planner <ArrowRight size={14} /></Link>
            <Button size="sm" onClick={() => { const d = dayModal; setDayModal(null); setEventModal({ open: true, event: null, date: d }); }}><Plus size={14} /> Add event or block</Button>
          </div>
        ) : undefined}
      >
        {dayModal && (
          <div className="space-y-5">
            <div>
              <p className="eyebrow mb-2">Schedule</p>
              {dayEvents.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-3 text-sm text-plum-500">No events or time blocks on this day yet.</p>
              ) : (
                <ul className="space-y-2">
                  {dayEvents.map((event) => (
                    <li key={event.id} className="flex items-start gap-3 rounded-2xl border border-white/80 bg-white/75 px-3.5 py-3" style={{ borderLeft: `4px solid ${eventColor(event)}` }}>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug text-ink">{event.title}</p>
                        <p className="mt-0.5 text-xs text-plum-500">{formatTimeRange(event.startTime, event.endTime)} · {event.category}{event.location ? ` · ${event.location}` : ''}</p>
                        {event.notes && <p className="mt-1.5 text-sm leading-relaxed text-plum-600">{event.notes}</p>}
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button type="button" onClick={() => { setDayModal(null); setEventModal({ open: true, event, date: event.date }); }} className="icon-btn h-8 w-8" aria-label={`Edit ${event.title}`}><Pencil size={14} /></button>
                        <button type="button" onClick={() => setDeleteTarget(event)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${event.title}`}><Trash2 size={14} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="eyebrow mb-2">Tasks due</p>
              {dayTasks.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-3 text-sm text-plum-500">No open tasks are due on this day.</p>
              ) : (
                <ul className="space-y-2">
                  {dayTasks.map((task) => (
                    <li key={task.id} className="flex items-center gap-3 rounded-2xl border border-plum-100/70 bg-white/70 px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => { updateItem('tasks', task.id, { done: true, completedAt: new Date().toISOString() }); toast('Task complete — gently well done.'); }}
                        className="h-5 w-5 shrink-0 rounded-full border-2 border-plum-300 transition hover:border-[var(--accent)]"
                        aria-label={`Complete ${task.title}`}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{task.title}</span>
                      {task.dueTime && <span className="text-xs text-plum-400">{formatTime12(task.dueTime)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="eyebrow mb-2">Routines</p>
              {dayRoutines.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-plum-200 bg-white/50 px-4 py-3 text-sm text-plum-500">No routines scheduled for this day.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {dayRoutines.map(({ routine, occ }) => (
                    <span key={routine.id} className="inline-flex items-center gap-1.5 rounded-full border border-plum-100 bg-white/75 px-3 py-1.5 text-xs font-semibold text-plum-700">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: routine.color }} />
                      {routine.title}
                      <span className="font-normal text-plum-400">
                        {occ.status === 'done' ? '· done' : occ.status === 'skipped' ? '· skipped' : '· open'}
                      </span>
                    </span>
                  ))}
                </div>
              )}
              <p className="mt-2 flex items-start gap-1.5 text-xs text-plum-400"><Repeat2 size={12} className="mt-0.5 shrink-0" /> Manage routine rhythm and history on the Routines page.</p>
            </div>

          </div>
        )}
      </Modal>

      <Modal
        open={eventModal.open}
        onClose={() => setEventModal({ open: false, event: null, date: eventModal.date })}
        title={eventModal.event ? 'Edit event or time block' : 'Add event or time block'}
        subtitle={formatLongDate(eventModal.date)}
        size="md"
      >
        <EventForm
          event={eventModal.event}
          defaultDate={eventModal.date}
          onDone={saveEvent}
          onCancel={() => setEventModal({ open: false, event: null, date: eventModal.date })}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteEvent}
        title="Delete this event?"
        description={deleteTarget ? `“${deleteTarget.title}” on ${formatLongDate(deleteTarget.date)} will be removed. This cannot be undone.` : ''}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
