import { describe, expect, it } from 'vitest';
import type { Goal, Milestone, Task } from '../types';
import { createDefaultState } from '../lib/state';
import {
  emptyMonthlyPlan,
  emptyWeeklyPlan,
  emptyYearlyPlan,
  getDailyPlan,
  getMonthlyPlan,
  getWeeklyPlan,
  getYearlyPlan,
  goalTaskStats,
  goalsForYear,
  milestoneProgress,
  projectTaskStats,
  togglePriority,
  upsertDailyPlan,
  upsertMonthlyPlan,
  upsertWeeklyPlan,
  upsertYearlyPlan,
} from '../lib/planning';

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g1',
    title: 'Learn French to B1',
    category: 'French',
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

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Review verbs',
    done: false,
    priority: 'medium',
    createdAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('plan defaults and upserts', () => {
  it('returns empty virtual plans when nothing is saved', () => {
    const state = createDefaultState();
    expect(getDailyPlan(state, '2029-03-14')).toMatchObject({ date: '2029-03-14', intention: '', priorityTaskIds: [] });
    expect(getWeeklyPlan(state, '2029-03-12')).toMatchObject({ weekStart: '2029-03-12', priorities: [] });
    expect(getMonthlyPlan(state, '2029-03')).toMatchObject({ month: '2029-03', objectives: [] });
    expect(getYearlyPlan(state, 2031)).toMatchObject({ year: 2031, vision: '', themeWords: [], focusAreas: [] });
    // virtual plans do not mutate stored arrays
    expect(state.yearlyPlans).toHaveLength(0);
  });

  it('inserts and then updates plans without duplicating, stamping updatedAt', () => {
    const first = upsertYearlyPlan([], { ...emptyYearlyPlan(2030), vision: 'Build deep focus' });
    expect(first).toHaveLength(1);
    expect(first[0].vision).toBe('Build deep focus');
    expect(first[0].updatedAt).not.toBe('');

    const second = upsertYearlyPlan(first, { ...first[0], vision: 'Build deep focus and fluency' });
    expect(second).toHaveLength(1);
    expect(second[0].vision).toBe('Build deep focus and fluency');

    const weekly = upsertWeeklyPlan([], { ...emptyWeeklyPlan('2030-01-07'), intention: 'Steady' });
    expect(weekly[0].intention).toBe('Steady');
    expect(upsertWeeklyPlan(weekly, { ...weekly[0], intention: 'Gentle' })[0].intention).toBe('Gentle');

    const monthly = upsertMonthlyPlan([], { ...emptyMonthlyPlan('2030-01'), intention: 'Begin' });
    expect(monthly[0].intention).toBe('Begin');
    expect(upsertMonthlyPlan(monthly, { ...monthly[0], intention: 'Begin again' })).toHaveLength(1);

    const daily = upsertDailyPlan([], { date: '2030-01-07', intention: 'Calm', gratitude: '', reflection: '', priorityTaskIds: [], updatedAt: '' });
    expect(upsertDailyPlan(daily, { ...daily[0], gratitude: 'Sunshine' })).toHaveLength(1);
    expect(upsertDailyPlan(daily, { ...daily[0], gratitude: 'Sunshine' })[0].gratitude).toBe('Sunshine');
  });

  it('toggles a weekly priority without touching other items', () => {
    const priorities = [
      { id: 'p1', text: 'Study', done: false },
      { id: 'p2', text: 'Rest', done: true },
    ];
    const next = togglePriority(priorities, 'p1');
    expect(next[0].done).toBe(true);
    expect(next[1]).toBe(priorities[1]);
    expect(togglePriority(next, 'missing')).toEqual(next);
  });
});

describe('goal and project progress helpers', () => {
  const milestones: Milestone[] = [
    { id: 'm1', goalId: 'g1', title: 'A1', done: true },
    { id: 'm2', goalId: 'g1', title: 'A2', done: true },
    { id: 'm3', goalId: 'g1', title: 'B1', done: false },
    { id: 'm4', goalId: 'g1', title: 'B2', done: false },
    { id: 'm5', goalId: 'g2', title: 'Other goal', done: false },
  ];

  it('computes milestone progress or null when a goal has no milestones', () => {
    expect(milestoneProgress('g1', milestones)).toBe(50);
    expect(milestoneProgress('g2', milestones)).toBe(0);
    expect(milestoneProgress('g3', milestones)).toBeNull();
    expect(milestoneProgress('g1', milestones.map((m) => ({ ...m, done: true })))).toBe(100);
  });

  it('computes task stats for a goal', () => {
    const tasks = [
      makeTask({ id: 't1', goalId: 'g1', done: true }),
      makeTask({ id: 't2', goalId: 'g1', done: false }),
      makeTask({ id: 't3', goalId: 'g2', done: true }),
    ];
    expect(goalTaskStats('g1', tasks)).toEqual({ total: 2, done: 1, percent: 50 });
    expect(goalTaskStats('g-none', tasks)).toEqual({ total: 0, done: 0, percent: 0 });
  });

  it('computes task stats for a project', () => {
    const state = createDefaultState();
    state.tasks = [
      makeTask({ id: 't1', projectId: 'p1', done: true }),
      makeTask({ id: 't2', projectId: 'p1', done: false }),
      makeTask({ id: 't3', projectId: 'p1', done: false }),
      makeTask({ id: 't4', projectId: 'p2', done: false }),
    ];
    expect(projectTaskStats(state, 'p1')).toEqual({ total: 3, done: 1, open: 2, percent: 33 });
    expect(projectTaskStats(state, 'none')).toEqual({ total: 0, done: 0, open: 0, percent: 0 });
  });
});

describe('goals across calendar years', () => {
  const goals: Goal[] = [
    makeGoal({ id: 'y2027', horizon: 'yearly', startDate: '2027-01-01', targetDate: '2027-12-31' }),
    makeGoal({ id: 'y2028', horizon: 'yearly', startDate: '2028-01-01', targetDate: '2028-06-30' }),
    makeGoal({ id: 'start-only-2028', horizon: 'yearly', startDate: '2028-03-01', targetDate: undefined }),
    makeGoal({ id: 'span', horizon: 'multi-year', startDate: '2026-09-01', targetDate: '2030-06-30' }),
    makeGoal({ id: 'open-ended', horizon: 'multi-year', startDate: '2029-01-01', targetDate: undefined }),
    makeGoal({ id: 'archived', horizon: 'multi-year', startDate: '2025-01-01', targetDate: '2032-12-31', status: 'archived' }),
    makeGoal({ id: 'completed-recent', horizon: 'yearly', startDate: '2027-02-01', targetDate: '2027-10-01', status: 'completed' }),
  ];

  it('keeps multi-year goals visible in every year they span', () => {
    expect(goalsForYear(goals, 2026).map((g) => g.id)).toEqual(['span']);
    expect(goalsForYear(goals, 2027).map((g) => g.id)).toEqual(['y2027', 'span', 'completed-recent']);
    expect(goalsForYear(goals, 2029).map((g) => g.id)).toEqual(['span', 'open-ended']);
    expect(goalsForYear(goals, 2030).map((g) => g.id)).toEqual(['span', 'open-ended']);
    expect(goalsForYear(goals, 2031).map((g) => g.id)).toEqual(['open-ended']);
  });

  it('filters yearly goals by target year and never shows archived goals', () => {
    expect(goalsForYear(goals, 2028).map((g) => g.id)).toEqual(['y2028', 'start-only-2028', 'span']);
    expect(goalsForYear(goals, 2032).map((g) => g.id)).toEqual(['open-ended']);
    expect(goalsForYear(goals, 2025)).toEqual([]);
  });
});
