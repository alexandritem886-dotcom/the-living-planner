import type {
  DailyPlan,
  Goal,
  Milestone,
  MonthlyPlan,
  PlannerState,
  PriorityItem,
  Task,
  WeeklyPlan,
  YearlyPlan,
} from '../types';
import { clampPercent, nowIso } from './dates';

export function emptyReview() {
  return { wins: '', challenges: '', lessons: '', nextWeek: '', rating: 0 };
}

export function emptyReflection() {
  return { wins: '', challenges: '', lessons: '', rating: 0 };
}

export function emptyDailyPlan(date: string): DailyPlan {
  return { date, intention: '', gratitude: '', reflection: '', priorityTaskIds: [], updatedAt: '' };
}

export function emptyWeeklyPlan(weekStart: string): WeeklyPlan {
  return { weekStart, intention: '', priorities: [], review: emptyReview(), updatedAt: '' };
}

export function emptyMonthlyPlan(month: string): MonthlyPlan {
  return { month, intention: '', objectives: [], reflection: emptyReflection(), updatedAt: '' };
}

export function emptyYearlyPlan(year: number): YearlyPlan {
  return { year, vision: '', themeWords: [], focusAreas: [], review: emptyReview(), updatedAt: '' };
}

export function getDailyPlan(state: PlannerState, date: string): DailyPlan {
  return state.dailyPlans.find((p) => p.date === date) ?? emptyDailyPlan(date);
}

export function getWeeklyPlan(state: PlannerState, weekStart: string): WeeklyPlan {
  return state.weeklyPlans.find((p) => p.weekStart === weekStart) ?? emptyWeeklyPlan(weekStart);
}

export function getMonthlyPlan(state: PlannerState, month: string): MonthlyPlan {
  return state.monthlyPlans.find((p) => p.month === month) ?? emptyMonthlyPlan(month);
}

export function getYearlyPlan(state: PlannerState, year: number): YearlyPlan {
  return state.yearlyPlans.find((p) => p.year === year) ?? emptyYearlyPlan(year);
}

export function upsertDailyPlan(plans: DailyPlan[], plan: DailyPlan): DailyPlan[] {
  const stamped = { ...plan, updatedAt: nowIso() };
  return plans.some((p) => p.date === plan.date)
    ? plans.map((p) => (p.date === plan.date ? stamped : p))
    : [...plans, stamped];
}

export function upsertWeeklyPlan(plans: WeeklyPlan[], plan: WeeklyPlan): WeeklyPlan[] {
  const stamped = { ...plan, updatedAt: nowIso() };
  return plans.some((p) => p.weekStart === plan.weekStart)
    ? plans.map((p) => (p.weekStart === plan.weekStart ? stamped : p))
    : [...plans, stamped];
}

export function upsertMonthlyPlan(plans: MonthlyPlan[], plan: MonthlyPlan): MonthlyPlan[] {
  const stamped = { ...plan, updatedAt: nowIso() };
  return plans.some((p) => p.month === plan.month)
    ? plans.map((p) => (p.month === plan.month ? stamped : p))
    : [...plans, stamped];
}

export function upsertYearlyPlan(plans: YearlyPlan[], plan: YearlyPlan): YearlyPlan[] {
  const stamped = { ...plan, updatedAt: nowIso() };
  return plans.some((p) => p.year === plan.year)
    ? plans.map((p) => (p.year === plan.year ? stamped : p))
    : [...plans, stamped];
}

export function togglePriority(priorities: PriorityItem[], id: string): PriorityItem[] {
  return priorities.map((p) => (p.id === id ? { ...p, done: !p.done } : p));
}

export function milestoneProgress(goalId: string, milestones: Milestone[]): number | null {
  const list = milestones.filter((m) => m.goalId === goalId);
  if (list.length === 0) return null;
  return clampPercent((list.filter((m) => m.done).length / list.length) * 100);
}

export function goalTaskStats(goalId: string, tasks: Task[]) {
  const linked = tasks.filter((t) => t.goalId === goalId);
  const done = linked.filter((t) => t.done).length;
  return { total: linked.length, done, percent: linked.length ? Math.round((done / linked.length) * 100) : 0 };
}

export function projectTaskStats(state: PlannerState, projectId: string) {
  const linked = state.tasks.filter((t) => t.projectId === projectId);
  const done = linked.filter((t) => t.done).length;
  return {
    total: linked.length,
    done,
    open: linked.length - done,
    percent: linked.length ? Math.round((done / linked.length) * 100) : 0,
  };
}

export function goalsForYear(goals: Goal[], year: number): Goal[] {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  return goals.filter((goal) => {
    if (goal.status === 'archived') return false;
    if (goal.horizon === 'multi-year') {
      const goalStart = goal.startDate || '0000-01-01';
      const goalEnd = goal.targetDate || '9999-12-31';
      return goalStart <= end && goalEnd >= start;
    }
    if (goal.targetDate) return goal.targetDate >= start && goal.targetDate <= end;
    return goal.startDate >= start && goal.startDate <= end;
  });
}

export function sortByTime<T>(items: T[], getTime: (item: T) => string | undefined): T[] {
  return [...items].sort((a, b) => (getTime(a) || '99:99').localeCompare(getTime(b) || '99:99'));
}

export function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => {
    const k = key(item);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
}
