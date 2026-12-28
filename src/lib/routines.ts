import type { Routine, RoutineLog, RoutineReschedule } from '../types';
import { WEEKDAYS_SHORT, addDays, diffDays, weekdayIndex } from './dates';

export type RoutineCellStatus = 'done' | 'skipped' | 'missed' | 'pending' | 'rescheduled' | 'off';

export interface RoutineOccurrence {
  scheduled: boolean;
  status: RoutineCellStatus;
  log?: RoutineLog;
  movedTo?: string;
  movedFrom?: string;
}

export function isRoutineScheduledByCadence(routine: Routine, dateKey: string): boolean {
  if (dateKey < routine.startDate) return false;
  const { cadence } = routine;
  switch (cadence.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return [1, 2, 3, 4, 5].includes(weekdayIndex(dateKey));
    case 'weekly':
      return cadence.days.length > 0 && cadence.days.includes(weekdayIndex(dateKey));
    case 'interval': {
      const interval = Math.max(1, cadence.interval || 1);
      return diffDays(routine.startDate, dateKey) % interval === 0;
    }
    default:
      return false;
  }
}

export function getRoutineOccurrence(
  routine: Routine,
  dateKey: string,
  logs: RoutineLog[],
  reschedules: RoutineReschedule[],
): RoutineOccurrence {
  const log = logs.find((l) => l.routineId === routine.id && l.date === dateKey);
  const movedAway = reschedules.find((r) => r.routineId === routine.id && r.fromDate === dateKey);
  const movedHere = reschedules.find((r) => r.routineId === routine.id && r.toDate === dateKey);
  const cadenceDue = !routine.archived && isRoutineScheduledByCadence(routine, dateKey);
  const scheduled = cadenceDue || Boolean(movedHere);

  if (log) {
    return { scheduled: true, status: log.status, log, movedFrom: movedHere?.fromDate };
  }
  if (movedAway) {
    return { scheduled: true, status: 'rescheduled', movedTo: movedAway.toDate };
  }
  if (scheduled) {
    return { scheduled: true, status: 'pending', movedFrom: movedHere?.fromDate };
  }
  return { scheduled: false, status: 'off' };
}

export function getRoutineHistory(
  routine: Routine,
  logs: RoutineLog[],
  reschedules: RoutineReschedule[],
  today: string,
  days = 28,
): Array<{ date: string; status: RoutineCellStatus; movedTo?: string; movedFrom?: string }> {
  const start = addDays(today, -(days - 1));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    if (date < routine.startDate) return { date, status: 'off' as RoutineCellStatus };
    const occ = getRoutineOccurrence(routine, date, logs, reschedules);
    let status = occ.status;
    if (status === 'pending' && date < today) status = 'missed';
    return { date, status, movedTo: occ.movedTo, movedFrom: occ.movedFrom };
  });
}

export interface RoutineConsistency {
  done: number;
  skipped: number;
  missed: number;
  pending: number;
  consistency: number;
  scheduledDays: number;
}

export function getRoutineConsistency(
  routine: Routine,
  logs: RoutineLog[],
  reschedules: RoutineReschedule[],
  today: string,
  days = 30,
): RoutineConsistency {
  let done = 0;
  let skipped = 0;
  let missed = 0;
  let pending = 0;
  const start = addDays(today, -(days - 1));
  for (let i = 0; i < days; i += 1) {
    const date = addDays(start, i);
    if (date < routine.startDate) continue;
    const occ = getRoutineOccurrence(routine, date, logs, reschedules);
    if (occ.status === 'done') done += 1;
    else if (occ.status === 'skipped') skipped += 1;
    else if (occ.status === 'pending') {
      if (date < today) missed += 1;
      else pending += 1;
    }
  }
  const denominator = done + missed;
  return {
    done,
    skipped,
    missed,
    pending,
    consistency: denominator === 0 ? 0 : Math.round((done / denominator) * 100),
    scheduledDays: done + missed + skipped + pending,
  };
}

export function routineCadenceLabel(routine: Routine): string {
  const { cadence } = routine;
  if (cadence.type === 'daily') return 'Every day';
  if (cadence.type === 'weekdays') return 'Weekdays';
  if (cadence.type === 'interval') return cadence.interval === 1 ? 'Every day' : `Every ${cadence.interval} days`;
  const days = [...cadence.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  if (days.length === 0) return 'No days selected';
  return days.map((d) => WEEKDAYS_SHORT[d]).join(', ');
}
