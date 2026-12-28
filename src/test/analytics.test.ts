import { describe, expect, it } from 'vitest';
import type { Goal, JournalEntry, ProofEntry, Routine, RoutineLog, StudySession, StudySubject, Task } from '../types';
import { createDefaultState } from '../lib/state';
import {
  goalCategoryData,
  proofByMonth,
  routineConsistencyData,
  studySeries,
  subjectStudyData,
  taskCompletionSeries,
  weeklyOverview,
} from '../lib/analytics';

const TODAY = '2027-06-10'; // Thursday; Monday-start week is 2027-06-07 .. 2027-06-13

function task(overrides: Partial<Task>): Task {
  return {
    id: 't',
    title: 'Task',
    done: false,
    priority: 'medium',
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function routineLog(routineId: string, date: string, status: 'done' | 'skipped'): RoutineLog {
  return { id: `log-${routineId}-${date}`, routineId, date, status, createdAt: `${date}T08:00:00.000Z` };
}

function goal(overrides: Partial<Goal>): Goal {
  return {
    id: 'g',
    title: 'Goal',
    category: 'IT',
    horizon: 'yearly',
    startDate: '2027-01-01',
    targetDate: '2027-12-31',
    status: 'active',
    progress: 0,
    color: '#c86a6a',
    createdAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function proof(id: string, date: string): ProofEntry {
  return { id, title: 'Proof', description: '', date, category: 'Academic', attachments: [], createdAt: `${date}T10:00:00.000Z` };
}

function journal(id: string, date: string): JournalEntry {
  return {
    id, date, title: 'Entry', content: '...', type: 'reflection', tags: [], isPrivate: false,
    createdAt: `${date}T10:00:00.000Z`, updatedAt: `${date}T10:00:00.000Z`,
  };
}

function buildState() {
  const state = createDefaultState();

  state.tasks = [
    task({ id: 't1', done: true, completedAt: '2027-06-08T10:00:00.000Z', createdAt: '2027-06-07T09:00:00.000Z' }),
    task({ id: 't2', done: true, completedAt: '2027-06-07T00:30:00.000Z', createdAt: '2027-06-07T09:00:00.000Z' }),
    // 2027-06-06 23:30 UTC is already Monday 2027-06-07 00:30 in Africa/Lagos
    task({ id: 't3', done: true, completedAt: '2027-06-06T23:30:00.000Z', createdAt: '2027-06-01T09:00:00.000Z' }),
    // 2027-06-06 22:30 UTC is Sunday 2027-06-06 23:30 in Africa/Lagos (previous week)
    task({ id: 't4', done: true, completedAt: '2027-06-06T22:30:00.000Z', createdAt: '2027-06-01T09:00:00.000Z' }),
    task({ id: 't5', done: false, createdAt: '2027-06-01T09:00:00.000Z' }),
  ];

  const r1: Routine = {
    id: 'r1', title: 'Morning stretch', category: 'Wellbeing',
    cadence: { type: 'daily', days: [], interval: 1 }, startDate: '2027-06-01', color: '#c86a6a',
    archived: false, createdAt: '2027-06-01T08:00:00.000Z',
  };
  const r2: Routine = {
    id: 'r2', title: 'Evening reading with an intentionally very long title', category: 'Learning',
    cadence: { type: 'daily', days: [], interval: 1 }, startDate: '2027-06-10', color: '#7054a8',
    archived: false, createdAt: '2027-06-10T08:00:00.000Z',
  };
  const rArchived: Routine = { ...r1, id: 'r3', title: 'Old routine', archived: true };
  state.routines = [r2, rArchived, r1];
  state.routineLogs = [
    routineLog('r1', '2027-06-07', 'done'),
    routineLog('r1', '2027-06-08', 'done'),
    routineLog('r1', '2027-06-09', 'done'),
    routineLog('r1', '2027-06-10', 'skipped'),
  ];

  state.studySessions = [
    { id: 's1', subjectId: 'sub-fr', date: '2027-06-07', minutes: 60 },
    { id: 's2', subjectId: 'sub-fr', date: '2027-06-08', minutes: 30 },
    { id: 's3', subjectId: 'sub-mandarin', date: '2027-06-08', minutes: 45 },
    { id: 's4', subjectId: 'sub-mandarin', date: '2027-05-30', minutes: 20 },
    { id: 's5', date: '2027-06-06', minutes: 30 },
  ] as StudySession[];

  state.subjects = [
    { id: 'sub-fr', title: 'French', category: 'French', status: 'learning', progress: 20, color: '#c86a6a', createdAt: '' },
    { id: 'sub-mandarin', title: 'Mandarin', category: 'Mandarin', status: 'learning', progress: 5, color: '#7054a8', createdAt: '' },
    { id: 'sub-it', title: 'IT', category: 'IT', status: 'planned', progress: 0, color: '#3f8b7c', createdAt: '' },
  ] as StudySubject[];

  state.goals = [
    goal({ id: 'g1', category: 'IT', progress: 40 }),
    goal({ id: 'g2', category: 'IT', progress: 70 }),
    goal({ id: 'g3', category: 'French', progress: 10, status: 'paused' }),
    goal({ id: 'g4', category: 'IT', progress: 100, status: 'archived' }),
    goal({ id: 'g5', category: 'Mandarin', progress: 100, status: 'completed' }),
  ];

  state.proof = [
    proof('p1', '2027-06-08'),
    proof('p2', '2027-06-10'),
    proof('p3', '2027-05-01'),
    proof('p4', '2027-01-15'),
    proof('p5', '2026-12-31'),
  ];
  state.journal = [journal('j1', '2027-06-07'), journal('j2', '2027-06-06')];

  return state;
}

describe('weekly overview', () => {
  it('aggregates the current week using the configured week start', () => {
    const state = buildState();
    const overview = weeklyOverview(state, TODAY, 'Africa/Lagos', 1);
    expect(overview.weekStart).toBe('2027-06-07');
    expect(overview.weekEnd).toBe('2027-06-13');
    expect(overview.tasksDone).toBe(3);
    expect(overview.routineDone).toBe(3);
    expect(overview.routineDue).toBe(6);
    expect(overview.routinePercent).toBe(50);
    expect(overview.studyMinutes).toBe(135); // 60 + 30 + 45 in Mon–Sun week
    expect(overview.activeGoals).toBe(2); // g1, g2 (paused, completed and archived excluded)
    expect(overview.avgGoal).toBe(55);
    expect(overview.proofCount).toBe(2);
    expect(overview.journalCount).toBe(1);
  });

  it('respects timezone when deciding which day a completion belongs to', () => {
    const state = buildState();
    // In UTC, t3 (23:30Z Sunday) falls in the previous week
    expect(weeklyOverview(state, TODAY, 'UTC', 1).tasksDone).toBe(2);
    // With Sunday week start, the week is 2027-06-06 .. 2027-06-12
    const sundayStart = weeklyOverview(state, TODAY, 'Africa/Lagos', 0);
    expect(sundayStart.weekStart).toBe('2027-06-06');
    expect(sundayStart.weekEnd).toBe('2027-06-12');
    expect(sundayStart.tasksDone).toBe(4);
  });
});

describe('chart series helpers', () => {
  it('builds 14-day task completion and creation series', () => {
    const series = taskCompletionSeries(buildState(), TODAY, 'Africa/Lagos', 14);
    expect(series).toHaveLength(14);
    expect(series[0].date).toBe('2027-05-28');
    expect(series[13].date).toBe(TODAY);
    const byDate = Object.fromEntries(series.map((d) => [d.date, d]));
    expect(byDate['2027-06-07'].completed).toBe(2); // t2 and t3
    expect(byDate['2027-06-08'].completed).toBe(1);
    expect(byDate['2027-06-06'].completed).toBe(1);
    expect(byDate['2027-06-07'].created).toBe(2);
    expect(byDate['2027-06-01'].created).toBe(3);
  });

  it('builds a study minutes series', () => {
    const series = studySeries(buildState(), TODAY, 7);
    expect(series.map((d) => [d.date, d.minutes, d.sessions])).toEqual([
      ['2027-06-04', 0, 0],
      ['2027-06-05', 0, 0],
      ['2027-06-06', 30, 1],
      ['2027-06-07', 60, 1],
      ['2027-06-08', 75, 2],
      ['2027-06-09', 0, 0],
      ['2027-06-10', 0, 0],
    ]);
  });

  it('computes routine consistency, excluding archived routines, sorted high to low', () => {
    const data = routineConsistencyData(buildState(), TODAY, 30);
    expect(data.map((d) => d.id)).toEqual(['r1', 'r2']);
    // 30-day window starts 2027-05-12, but the routine only exists from 2027-06-01:
    // 06-01..06-06 missed (6), 06-07..06-09 done (3), 06-10 skipped (1) → 3 / 9 = 33%
    expect(data[0]).toMatchObject({ done: 3, skipped: 1, missed: 6, pending: 0, consistency: 33 });
    expect(data[1]).toMatchObject({ consistency: 0, pending: 1 });
    // long names are truncated for chart labels but preserved in fullName
    expect(data[1].name.endsWith('…')).toBe(true);
    expect(data[1].name.length).toBeLessThanOrEqual(18);
    expect(data[1].fullName).toBe('Evening reading with an intentionally very long title');
  });

  it('groups study time by subject and omits subjects without sessions', () => {
    expect(subjectStudyData(buildState())).toEqual([
      { id: 'sub-fr', name: 'French', value: 90, color: '#c86a6a' },
      { id: 'sub-mandarin', name: 'Mandarin', value: 65, color: '#7054a8' },
    ]);
  });

  it('averages progress per goal category for active and paused goals', () => {
    expect(goalCategoryData(buildState())).toEqual([
      { category: 'IT', progress: 55, goals: 2 },
      { category: 'French', progress: 10, goals: 1 },
    ]);
  });

  it('counts proof entries across the last six months including year boundaries', () => {
    const data = proofByMonth(buildState(), TODAY, 6);
    expect(data.map((d) => [d.key, d.label, d.count])).toEqual([
      ['2027-01', 'Jan', 1],
      ['2027-02', 'Feb', 0],
      ['2027-03', 'Mar', 0],
      ['2027-04', 'Apr', 0],
      ['2027-05', 'May', 1],
      ['2027-06', 'Jun', 2],
    ]);

    const state = buildState();
    state.proof = [proof('n1', '2027-01-02'), proof('n2', '2026-12-31')];
    const acrossYear = proofByMonth(state, '2027-02-15', 4);
    expect(acrossYear.map((d) => [d.key, d.count])).toEqual([
      ['2026-11', 0], ['2026-12', 1], ['2027-01', 1], ['2027-02', 0],
    ]);
  });
});
