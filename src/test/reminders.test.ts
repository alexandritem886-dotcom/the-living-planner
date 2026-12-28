import { describe, expect, it } from 'vitest';
import type { Goal, Milestone, PlannerEvent, Reminder, Task } from '../types';
import { createDefaultState } from '../lib/state';
import {
  buildReminderItems,
  calendarDayOfReminder,
  isReminderDueNow,
  reminderDateTime,
  reminderStatus,
  type ReminderItem,
} from '../lib/reminders';

const TODAY = '2027-06-10';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Submit assignment',
    done: false,
    dueDate: TODAY,
    priority: 'high',
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeEvent(overrides: Partial<PlannerEvent> = {}): PlannerEvent {
  return {
    id: 'e1',
    title: 'Lecture',
    date: TODAY,
    startTime: '10:00',
    category: 'University',
    kind: 'event',
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g1',
    title: 'Portfolio website',
    category: 'IT',
    horizon: 'yearly',
    startDate: '2027-01-01',
    targetDate: '2027-12-31',
    status: 'active',
    progress: 30,
    color: '#c86a6a',
    createdAt: '2027-01-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeMilestone(overrides: Partial<Milestone> = {}): Milestone {
  return {
    id: 'm1',
    goalId: 'g1',
    title: 'Publish first case study',
    done: false,
    dueDate: '2027-07-01',
    ...overrides,
  };
}

function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 'rem1',
    title: 'Call home',
    date: TODAY,
    time: '19:00',
    done: false,
    createdAt: '2027-06-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeItem(overrides: Partial<ReminderItem> = {}): ReminderItem {
  return {
    id: 'x',
    kind: 'task',
    auto: true,
    title: 'Item',
    detail: 'Task',
    date: TODAY,
    time: '09:00',
    timed: true,
    done: false,
    path: '/daily',
    ...overrides,
  };
}

describe('deriving reminders from planner data', () => {
  it('creates items for open tasks, upcoming events, active goals and open milestones', () => {
    const state = createDefaultState();
    state.tasks = [
      makeTask(),
      makeTask({ id: 'done-task', done: true }),
      makeTask({ id: 'no-date', dueDate: undefined }),
      makeTask({ id: 'earlier-task', title: 'Old task', dueDate: '2027-06-08', dueTime: '08:00' }),
    ];
    state.events = [
      makeEvent(),
      makeEvent({ id: 'past', title: 'Past event', date: '2027-06-09' }),
      makeEvent({ id: 'block', title: 'Study block', kind: 'block', startTime: undefined, date: '2027-06-12' }),
    ];
    state.goals = [
      makeGoal(),
      makeGoal({ id: 'archived-goal', title: 'Archived', status: 'archived' }),
      makeGoal({ id: 'paused', title: 'Paused goal', status: 'paused' }),
      makeGoal({ id: 'no-deadline', targetDate: undefined }),
    ];
    state.milestones = [
      makeMilestone(),
      makeMilestone({ id: 'm-done', title: 'Done milestone', done: true }),
      makeMilestone({ id: 'm-archived', goalId: 'archived-goal', title: 'Archived milestone' }),
      makeMilestone({ id: 'm-orphan', goalId: 'missing-goal', title: 'Orphan milestone' }),
    ];
    state.reminders = [makeReminder(), makeReminder({ id: 'rem-done', title: 'Done reminder', done: true })];

    const items = buildReminderItems(state, TODAY);
    const ids = items.map((i) => i.id);

    expect(ids).toContain(`task:t1:${TODAY}`);
    expect(ids).toContain('task:earlier-task:2027-06-08');
    expect(ids).not.toContain('task:done-task:2027-06-10');
    expect(ids.some((id) => id.startsWith('task:no-date'))).toBe(false);

    expect(ids).toContain(`event:e1:${TODAY}`);
    expect(ids).toContain('event:block:2027-06-12');
    expect(ids).not.toContain('event:past:2027-06-09');

    expect(ids).toContain('goal:g1:2027-12-31');
    expect(ids).not.toContain('goal:archived-goal:2027-12-31');
    expect(ids.some((id) => id.startsWith('goal:paused'))).toBe(false);
    expect(ids.some((id) => id.startsWith('goal:no-deadline'))).toBe(false);

    expect(ids).toContain('milestone:m1:2027-07-01');
    expect(ids).not.toContain('milestone:m-done:2027-07-01');
    expect(ids).not.toContain('milestone:m-archived:2027-07-01');
    expect(ids).toContain('milestone:m-orphan:2027-07-01');

    expect(ids).toContain('manual:rem1');
    expect(ids).toContain('manual:rem-done');

    const taskItem = items.find((i) => i.id === `task:t1:${TODAY}`)!;
    expect(taskItem).toMatchObject({ kind: 'task', auto: true, timed: false, time: '09:00', path: `/daily?date=${TODAY}` });

    const blockItem = items.find((i) => i.id === 'event:block:2027-06-12')!;
    expect(blockItem.detail).toContain('Time block');
    expect(blockItem.timed).toBe(false);

    const manualDone = items.find((i) => i.id === 'manual:rem-done')!;
    expect(manualDone.done).toBe(true);
    expect(manualDone.auto).toBe(false);

    const orphan = items.find((i) => i.id === 'milestone:m-orphan:2027-07-01')!;
    expect(orphan.path).toBe('/goals');
    expect(orphan.detail).toBe('Milestone');
  });

  it('sorts open items by date and time and pushes completed ones to the end', () => {
    const state = createDefaultState();
    state.tasks = [
      makeTask({ id: 't-late', dueDate: '2027-06-12' }),
      makeTask({ id: 't-today-late', dueDate: TODAY, dueTime: '16:00' }),
      makeTask({ id: 't-today-early', dueDate: TODAY, dueTime: '07:00' }),
    ];
    state.reminders = [makeReminder({ id: 'r-done', done: true, date: '2027-06-01', time: '08:00' })];

    const items = buildReminderItems(state, TODAY);
    expect(items.map((i) => i.id)).toEqual([
      `task:t-today-early:${TODAY}`,
      `task:t-today-late:${TODAY}`,
      'task:t-late:2027-06-12',
      'manual:r-done',
    ]);
  });

  it('hides dismissed automatic reminders but keeps manual ones', () => {
    const state = createDefaultState();
    state.tasks = [makeTask()];
    state.events = [makeEvent()];
    state.reminders = [makeReminder()];
    state.settings.dismissedAuto = [`task:t1:${TODAY}`, `event:e1:${TODAY}`, 'manual:rem1'];

    const ids = buildReminderItems(state, TODAY).map((i) => i.id);
    expect(ids).toEqual(['manual:rem1']);
  });
});

describe('reminder timing and status', () => {
  it('classifies overdue, today and upcoming items', () => {
    expect(reminderStatus(makeItem({ date: '2027-06-09' }), TODAY, 600)).toBe('overdue');
    expect(reminderStatus(makeItem({ date: '2027-06-11' }), TODAY, 600)).toBe('upcoming');
    // today, timed 09:00, now 10:00 → overdue
    expect(reminderStatus(makeItem({ date: TODAY, time: '09:00', timed: true }), TODAY, 600)).toBe('overdue');
    // today, timed 11:00, now 10:00 → still today
    expect(reminderStatus(makeItem({ date: TODAY, time: '11:00', timed: true }), TODAY, 600)).toBe('today');
    // today, timed at exactly now → today
    expect(reminderStatus(makeItem({ date: TODAY, time: '10:00', timed: true }), TODAY, 600)).toBe('today');
    // today, untimed → today regardless of the clock
    expect(reminderStatus(makeItem({ date: TODAY, time: '09:00', timed: false }), TODAY, 1200)).toBe('today');
  });

  it('converts reminder wall-clock times in the user timezone to UTC', () => {
    const item = makeItem({ date: '2027-06-10', time: '05:30' });
    expect(reminderDateTime(item, 'Africa/Lagos').toISOString()).toBe('2027-06-10T04:30:00.000Z');
    expect(reminderDateTime(item, 'Europe/London').toISOString()).toBe('2027-06-10T04:30:00.000Z');
    expect(reminderDateTime(makeItem({ date: '2027-06-10', time: '09:00', timed: false }), 'Africa/Lagos').toISOString())
      .toBe('2027-06-10T08:00:00.000Z');
  });

  it('detects when a reminder is due within its 15-minute notification window', () => {
    const item = makeItem({ date: '2027-06-10', time: '05:30' }); // 04:30 UTC in Lagos
    expect(isReminderDueNow(item, 'Africa/Lagos', new Date('2027-06-10T04:29:59Z'))).toBe(false);
    expect(isReminderDueNow(item, 'Africa/Lagos', new Date('2027-06-10T04:30:00Z'))).toBe(true);
    expect(isReminderDueNow(item, 'Africa/Lagos', new Date('2027-06-10T04:44:59Z'))).toBe(true);
    expect(isReminderDueNow(item, 'Africa/Lagos', new Date('2027-06-10T04:45:01Z'))).toBe(false);
    expect(isReminderDueNow(makeItem({ done: true }), 'Africa/Lagos', new Date('2027-06-10T04:30:00Z'))).toBe(false);
    expect(isReminderDueNow(makeItem({ date: '2027-01-15', time: '12:00' }), 'America/New_York', new Date('2027-01-15T17:00:00Z'))).toBe(true);
  });

  it('exposes a sortable day value for calendar badges', () => {
    expect(calendarDayOfReminder(makeItem({ date: '2027-06-10' }))).toBe(Date.UTC(2027, 5, 10));
  });
});
