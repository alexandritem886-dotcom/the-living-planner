import type { PlannerState } from '../types';
import { addDays, formatShortDate, isoToDateKeyInTimezone, lastNDays, weekStartKey } from './dates';
import { getRoutineConsistency } from './routines';
import { clampPercent } from './dates';

export function taskCompletionSeries(state: PlannerState, today: string, timezone: string, days = 14) {
  const dates = lastNDays(today, days);
  const completedByDay: Record<string, number> = {};
  const createdByDay: Record<string, number> = {};
  for (const task of state.tasks) {
    if (task.done && task.completedAt) {
      const key = isoToDateKeyInTimezone(task.completedAt, timezone);
      completedByDay[key] = (completedByDay[key] || 0) + 1;
    }
    const createdKey = isoToDateKeyInTimezone(task.createdAt, timezone);
    createdByDay[createdKey] = (createdByDay[createdKey] || 0) + 1;
  }
  return dates.map((date) => ({
    date,
    label: formatShortDate(date),
    completed: completedByDay[date] || 0,
    created: createdByDay[date] || 0,
  }));
}

export function studySeries(state: PlannerState, today: string, days = 14) {
  const dates = lastNDays(today, days);
  const minutesByDay: Record<string, number> = {};
  const sessionsByDay: Record<string, number> = {};
  for (const session of state.studySessions) {
    minutesByDay[session.date] = (minutesByDay[session.date] || 0) + session.minutes;
    sessionsByDay[session.date] = (sessionsByDay[session.date] || 0) + 1;
  }
  return dates.map((date) => ({
    date,
    label: formatShortDate(date),
    minutes: minutesByDay[date] || 0,
    sessions: sessionsByDay[date] || 0,
  }));
}

export function routineConsistencyData(state: PlannerState, today: string, days = 30) {
  return state.routines
    .filter((r) => !r.archived)
    .map((routine) => {
      const consistency = getRoutineConsistency(
        routine, state.routineLogs, state.routineReschedules, today, days,
      );
      return {
        id: routine.id,
        name: routine.title.length > 18 ? `${routine.title.slice(0, 17)}…` : routine.title,
        fullName: routine.title,
        color: routine.color,
        ...consistency,
      };
    })
    .sort((a, b) => b.consistency - a.consistency);
}

export function subjectStudyData(state: PlannerState) {
  return state.subjects
    .map((subject) => {
      const minutes = state.studySessions
        .filter((s) => s.subjectId === subject.id)
        .reduce((sum, s) => sum + s.minutes, 0);
      return { id: subject.id, name: subject.title, value: minutes, color: subject.color };
    })
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function goalCategoryData(state: PlannerState) {
  const active = state.goals.filter((g) => g.status === 'active' || g.status === 'paused');
  const groups = new Map<string, { total: number; count: number }>();
  for (const goal of active) {
    const g = groups.get(goal.category) || { total: 0, count: 0 };
    g.total += clampPercent(goal.progress);
    g.count += 1;
    groups.set(goal.category, g);
  }
  return Array.from(groups.entries())
    .map(([category, g]) => ({ category, progress: Math.round(g.total / g.count), goals: g.count }))
    .sort((a, b) => b.progress - a.progress);
}

export function proofByMonth(state: PlannerState, today: string, months = 6) {
  const [year, month] = today.split('-').map(Number);
  const result: Array<{ key: string; label: string; count: number }> = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const count = state.proof.filter((p) => p.date.startsWith(key)).length;
    result.push({ key, label: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), count });
  }
  return result;
}

export function weeklyOverview(state: PlannerState, today: string, timezone: string, weekStartsOn: 0 | 1) {
  const start = weekStartKey(today, weekStartsOn);
  const end = addDays(start, 6);
  const inWeek = (date?: string) => Boolean(date && date >= start && date <= end);

  const tasksDone = state.tasks.filter((t) => {
    if (!t.done) return false;
    const day = t.completedAt ? isoToDateKeyInTimezone(t.completedAt, timezone) : '';
    return inWeek(day);
  }).length;

  const routineStats = state.routines
    .filter((r) => !r.archived)
    .map((routine) => getRoutineConsistency(routine, state.routineLogs, state.routineReschedules, today, 7));
  const routineDue = routineStats.reduce((sum, s) => sum + s.done + s.missed, 0);
  const routineDone = routineStats.reduce((sum, s) => sum + s.done, 0);
  const routinePercent = routineDue ? Math.round((routineDone / routineDue) * 100) : 0;

  const studyMinutes = state.studySessions
    .filter((s) => inWeek(s.date))
    .reduce((sum, s) => sum + s.minutes, 0);

  const activeGoals = state.goals.filter((g) => g.status === 'active');
  const avgGoal = activeGoals.length
    ? Math.round(activeGoals.reduce((sum, g) => sum + g.progress, 0) / activeGoals.length)
    : 0;

  const proofCount = state.proof.filter((p) => inWeek(p.date)).length;
  const journalCount = state.journal.filter((j) => inWeek(j.date)).length;

  return {
    weekStart: start, weekEnd: end, tasksDone, routineDone, routineDue, routinePercent,
    studyMinutes, activeGoals: activeGoals.length, avgGoal, proofCount, journalCount,
  };
}
