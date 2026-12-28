import { describe, expect, it } from 'vitest';
import type { Routine, RoutineLog, RoutineReschedule } from '../types';
import {
  getRoutineConsistency,
  getRoutineHistory,
  getRoutineOccurrence,
  isRoutineScheduledByCadence,
  routineCadenceLabel,
} from '../lib/routines';

function makeRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: 'r1',
    title: 'Morning stretch',
    category: 'Wellbeing',
    cadence: { type: 'daily', days: [], interval: 1 },
    startDate: '2027-06-01',
    color: '#c86a6a',
    archived: false,
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function log(routineId: string, date: string, status: 'done' | 'skipped'): RoutineLog {
  return { id: `log-${date}`, routineId, date, status, createdAt: `${date}T08:00:00.000Z` };
}

function reschedule(routineId: string, fromDate: string, toDate: string): RoutineReschedule {
  return { id: `res-${fromDate}`, routineId, fromDate, toDate, createdAt: `${fromDate}T08:00:00.000Z` };
}

describe('routine cadence', () => {
  it('respects start dates and daily cadence', () => {
    const routine = makeRoutine({ startDate: '2027-06-04' });
    expect(isRoutineScheduledByCadence(routine, '2027-06-03')).toBe(false);
    expect(isRoutineScheduledByCadence(routine, '2027-06-04')).toBe(true);
    expect(isRoutineScheduledByCadence(routine, '2027-06-05')).toBe(true);
  });

  it('handles weekday cadence (Mon 2027-06-07 .. Fri 2027-06-11)', () => {
    const routine = makeRoutine({ cadence: { type: 'weekdays', days: [], interval: 1 } });
    expect(isRoutineScheduledByCadence(routine, '2027-06-07')).toBe(true);
    expect(isRoutineScheduledByCadence(routine, '2027-06-11')).toBe(true);
    expect(isRoutineScheduledByCadence(routine, '2027-06-12')).toBe(false); // Saturday
    expect(isRoutineScheduledByCadence(routine, '2027-06-13')).toBe(false); // Sunday
  });

  it('handles weekly day selections', () => {
    const routine = makeRoutine({ cadence: { type: 'weekly', days: [1, 3], interval: 1 } });
    expect(isRoutineScheduledByCadence(routine, '2027-06-07')).toBe(true); // Monday
    expect(isRoutineScheduledByCadence(routine, '2027-06-08')).toBe(false);
    expect(isRoutineScheduledByCadence(routine, '2027-06-09')).toBe(true); // Wednesday
    expect(routineCadenceLabel(routine)).toBe('Mon, Wed');

    const weekdays = makeRoutine({ cadence: { type: 'weekdays', days: [], interval: 1 } });
    expect(routineCadenceLabel(weekdays)).toBe('Weekdays');
    const weekends = makeRoutine({ cadence: { type: 'weekly', days: [0, 6], interval: 1 } });
    expect(routineCadenceLabel(weekends)).toBe('Weekends');
    const empty = makeRoutine({ cadence: { type: 'weekly', days: [], interval: 1 } });
    expect(routineCadenceLabel(empty)).toBe('No days selected');
    expect(isRoutineScheduledByCadence(empty, '2027-06-07')).toBe(false);
  });

  it('handles interval cadence counted from the start date', () => {
    const routine = makeRoutine({
      startDate: '2027-06-04',
      cadence: { type: 'interval', days: [], interval: 3 },
    });
    expect(isRoutineScheduledByCadence(routine, '2027-06-04')).toBe(true);
    expect(isRoutineScheduledByCadence(routine, '2027-06-05')).toBe(false);
    expect(isRoutineScheduledByCadence(routine, '2027-06-07')).toBe(true);
    expect(isRoutineScheduledByCadence(routine, '2027-06-10')).toBe(true);
    expect(routineCadenceLabel(routine)).toBe('Every 3 days');
  });
});

describe('routine occurrences', () => {
  it('returns pending for due days and off for non-due days', () => {
    const routine = makeRoutine({ cadence: { type: 'weekdays', days: [], interval: 1 } });
    expect(getRoutineOccurrence(routine, '2027-06-07', [], [])).toEqual({ scheduled: true, status: 'pending', movedFrom: undefined });
    expect(getRoutineOccurrence(routine, '2027-06-12', [], [])).toEqual({ scheduled: false, status: 'off' });
    expect(getRoutineOccurrence(routine, '2027-05-31', [], [])).toEqual({ scheduled: false, status: 'off' });
  });

  it('returns log statuses and ignores archived routines without logs', () => {
    const routine = makeRoutine();
    expect(getRoutineOccurrence(routine, '2027-06-04', [log('r1', '2027-06-04', 'done')], []).status).toBe('done');
    expect(getRoutineOccurrence(routine, '2027-06-05', [log('r1', '2027-06-05', 'skipped')], []).status).toBe('skipped');

    const archived = makeRoutine({ archived: true });
    expect(getRoutineOccurrence(archived, '2027-06-04', [], []).status).toBe('off');
    expect(getRoutineOccurrence(archived, '2027-06-04', [log('r1', '2027-06-04', 'done')], []).status).toBe('done');
  });

  it('moves occurrences when rescheduled, and a log still wins', () => {
    const routine = makeRoutine({ cadence: { type: 'weekdays', days: [], interval: 1 } });
    const reschedules = [reschedule('r1', '2027-06-07', '2027-06-12')]; // Monday → Saturday

    const from = getRoutineOccurrence(routine, '2027-06-07', [], reschedules);
    expect(from).toEqual({ scheduled: true, status: 'rescheduled', movedTo: '2027-06-12', movedFrom: undefined });

    // Saturday is not normally due, but the reschedule makes it scheduled.
    const to = getRoutineOccurrence(routine, '2027-06-12', [], reschedules);
    expect(to).toEqual({ scheduled: true, status: 'pending', movedFrom: '2027-06-07' });

    // Logging the original day as done takes precedence over the reschedule.
    const logged = getRoutineOccurrence(routine, '2027-06-07', [log('r1', '2027-06-07', 'done')], reschedules);
    expect(logged.status).toBe('done');
  });
});

describe('routine history and consistency (non-punitive)', () => {
  const routine = makeRoutine({ startDate: '2027-06-04' });
  const today = '2027-06-10';
  const logs = [
    log('r1', '2027-06-04', 'done'),
    log('r1', '2027-06-05', 'done'),
    log('r1', '2027-06-06', 'skipped'),
  ];

  it('marks past pending days as missed but leaves today pending', () => {
    const history = getRoutineHistory(routine, logs, [], today, 8);
    expect(history.map((h) => [h.date, h.status])).toEqual([
      ['2027-06-03', 'off'],
      ['2027-06-04', 'done'],
      ['2027-06-05', 'done'],
      ['2027-06-06', 'skipped'],
      ['2027-06-07', 'missed'],
      ['2027-06-08', 'missed'],
      ['2027-06-09', 'missed'],
      ['2027-06-10', 'pending'],
    ]);
  });

  it('excludes skipped days and future pending days from consistency', () => {
    const stats = getRoutineConsistency(routine, logs, [], today, 7);
    expect(stats).toEqual({
      done: 2,
      skipped: 1,
      missed: 3,
      pending: 1,
      consistency: 40,
      scheduledDays: 7,
    });
  });

  it('returns 0 consistency instead of NaN when nothing was due or everything was skipped', () => {
    const shortRoutine = makeRoutine({ startDate: '2027-06-03' });
    const skippedOnly = [log('r1', '2027-06-03', 'skipped'), log('r1', '2027-06-04', 'skipped')];
    const stats = getRoutineConsistency(shortRoutine, skippedOnly, [], '2027-06-05', 7);
    expect(stats.done).toBe(0);
    expect(stats.missed).toBe(0);
    expect(stats.skipped).toBe(2);
    expect(stats.pending).toBe(1);
    expect(stats.consistency).toBe(0);
  });

  it('does not count days before the routine existed', () => {
    const stats = getRoutineConsistency(routine, [], [], '2027-06-04', 30);
    expect(stats.missed).toBe(0);
    expect(stats.pending).toBe(1);
    expect(stats.scheduledDays).toBe(1);
  });

  it('counts rescheduled days as neither done nor missed', () => {
    const reschedules = [reschedule('r1', '2027-06-07', '2027-06-08')];
    const stats = getRoutineConsistency(routine, logs, reschedules, today, 7);
    // 06-07 moved away (not counted); 06-08 moved here (past, so missed); 06-09 missed; 06-10 pending
    expect(stats.done).toBe(2);
    expect(stats.skipped).toBe(1);
    expect(stats.missed).toBe(2);
    expect(stats.pending).toBe(1);
    expect(stats.consistency).toBe(50);
  });
});
