import type { PlannerState } from '../types';
import { dateKeyToUtcDate, zonedDateTimeToUtc } from './dates';

export type ReminderKind = 'task' | 'event' | 'goal' | 'milestone' | 'manual';
export type ReminderStatus = 'overdue' | 'today' | 'upcoming';

export interface ReminderItem {
  id: string;
  kind: ReminderKind;
  auto: boolean;
  title: string;
  detail: string;
  date: string;
  time?: string;
  timed: boolean;
  done: boolean;
  path: string;
  note?: string;
  ring?: boolean;
}

export function buildReminderItems(state: PlannerState, today: string): ReminderItem[] {
  const items: ReminderItem[] = [];
  const dismissed = new Set(state.settings.dismissedAuto);

  for (const task of state.tasks) {
    if (task.done || !task.dueDate) continue;
    const id = `task:${task.id}:${task.dueDate}`;
    if (dismissed.has(id)) continue;
    items.push({
      id, kind: 'task', auto: true, title: task.title,
      detail: task.projectId ? 'Task due' : 'Task',
      date: task.dueDate, time: task.dueTime || '09:00', timed: Boolean(task.dueTime),
      done: false, path: `/daily?date=${task.dueDate}`,
    });
  }

  for (const event of state.events) {
    if (event.date < today) continue;
    const id = `event:${event.id}:${event.date}`;
    if (dismissed.has(id)) continue;
    items.push({
      id, kind: 'event', auto: true, title: event.title,
      detail: `${event.kind === 'block' ? 'Time block' : 'Event'} · ${event.category}`,
      date: event.date, time: event.startTime || '09:00', timed: Boolean(event.startTime),
      done: false, path: `/calendar?date=${event.date}`,
    });
  }

  for (const goal of state.goals) {
    if (goal.status !== 'active' || !goal.targetDate) continue;
    const id = `goal:${goal.id}:${goal.targetDate}`;
    if (dismissed.has(id)) continue;
    items.push({
      id, kind: 'goal', auto: true, title: goal.title,
      detail: `Goal deadline · ${goal.category}`,
      date: goal.targetDate, time: '09:00', timed: false,
      done: false, path: `/goals?open=${goal.id}`,
    });
  }

  for (const milestone of state.milestones) {
    if (milestone.done || !milestone.dueDate) continue;
    const goal = state.goals.find((g) => g.id === milestone.goalId);
    if (goal?.status === 'archived') continue;
    const id = `milestone:${milestone.id}:${milestone.dueDate}`;
    if (dismissed.has(id)) continue;
    items.push({
      id, kind: 'milestone', auto: true, title: milestone.title,
      detail: goal ? `Milestone · ${goal.title}` : 'Milestone',
      date: milestone.dueDate, time: '09:00', timed: false,
      done: false, path: goal ? `/goals?open=${goal.id}` : '/goals',
    });
  }

  for (const reminder of state.reminders) {
    items.push({
      id: `manual:${reminder.id}`, kind: 'manual', auto: false, title: reminder.title,
      detail: 'Custom reminder', date: reminder.date, time: reminder.time, timed: true,
      done: reminder.done, path: '/reminders', note: reminder.note, ring: reminder.ring,
    });
  }

  return items.sort(compareReminderItems);
}

export function compareReminderItems(a: ReminderItem, b: ReminderItem): number {
  const aDone = a.done ? 1 : 0;
  const bDone = b.done ? 1 : 0;
  if (aDone !== bDone) return aDone - bDone;
  const dateCmp = a.date.localeCompare(b.date);
  if (dateCmp !== 0) return dateCmp;
  return (a.time || '99:99').localeCompare(b.time || '99:99');
}

export function reminderStatus(item: ReminderItem, today: string, nowMinutes: number): ReminderStatus {
  if (item.date < today) return 'overdue';
  if (item.date > today) return 'upcoming';
  if (item.timed && item.time) {
    const [h, m] = item.time.split(':').map(Number);
    if (h * 60 + m < nowMinutes) return 'overdue';
  }
  return 'today';
}

export function reminderDateTime(item: ReminderItem, timezone: string): Date {
  return zonedDateTimeToUtc(item.date, item.time || '09:00', timezone);
}

export function isReminderDueNow(item: ReminderItem, timezone: string, now: Date = new Date()): boolean {
  if (item.done) return false;
  const due = reminderDateTime(item, timezone).getTime();
  const delta = now.getTime() - due;
  return delta >= 0 && delta <= 15 * 60 * 1000;
}

export function calendarDayOfReminder(item: ReminderItem): number {
  return dateKeyToUtcDate(item.date).getTime();
}
