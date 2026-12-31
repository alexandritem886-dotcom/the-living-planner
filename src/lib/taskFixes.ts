import type { PlannerState, Task } from '../types';
import { relativeDayLabel } from './dates';

export type TaskFixKind = 'reschedule' | 'tidy';

export interface TaskFix {
  id: string;
  kind: TaskFixKind;
  taskId: string;
  title: string;
  from: string;
  to: string;
  reason: string;
}

function tidyTitle(title: string): string {
  const collapsed = title.replace(/\s+/g, ' ').trim();
  if (!collapsed) return collapsed;
  return collapsed.charAt(0).toUpperCase() + collapsed.slice(1);
}

/**
 * Rule-based task tidy that works offline: suggests realistic dates for overdue tasks and
 * cleans up messy titles. Nothing is written until the caller applies selected fixes.
 */
export function analyzeTaskFixes(tasks: Task[], today: string): TaskFix[] {
  const fixes: TaskFix[] = [];
  for (const task of tasks) {
    if (task.done) continue;
    if (task.dueDate && task.dueDate < today) {
      fixes.push({
        id: `reschedule:${task.id}:${task.dueDate}`,
        kind: 'reschedule',
        taskId: task.id,
        title: task.title,
        from: task.dueDate,
        to: today,
        reason: `Overdue since ${task.dueDate}. A fresh date of today makes it easy to start — or edit it to another day afterwards.`,
      });
    }
    const cleaned = tidyTitle(task.title);
    if (cleaned && cleaned !== task.title) {
      fixes.push({
        id: `tidy:${task.id}`,
        kind: 'tidy',
        taskId: task.id,
        title: task.title,
        from: task.title,
        to: cleaned,
        reason: 'Tidies spacing and capitalisation so the task reads clearly at a glance.',
      });
    }
  }
  return fixes.sort((a, b) => (a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === 'reschedule' ? -1 : 1));
}

export function applyTaskFixes(tasks: Task[], fixes: TaskFix[]): { tasks: Task[]; applied: number } {
  const byTask = new Map<string, TaskFix[]>();
  for (const fix of fixes) {
    const list = byTask.get(fix.taskId) ?? [];
    list.push(fix);
    byTask.set(fix.taskId, list);
  }
  let applied = 0;
  const next = tasks.map((task) => {
    const list = byTask.get(task.id);
    if (!list || task.done) return task;
    let updated = task;
    for (const fix of list) {
      if (fix.kind === 'reschedule') {
        updated = { ...updated, dueDate: fix.to };
        applied += 1;
      } else if (fix.kind === 'tidy') {
        updated = { ...updated, title: fix.to };
        applied += 1;
      }
    }
    return updated;
  });
  return { tasks: next, applied };
}

export function parseSubtaskLines(text: string, max = 6): string[] {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    line = line.replace(/^[-*•–—]\s+/, '').replace(/^\d+[.)]\s*/, '').replace(/^\[[ xX]\]\s*/, '');
    line = line.replace(/^\*\*(.+)\*\*$/, '$1').trim();
    if (line.length < 2 || line.length > 140) continue;
    if (
      /^here (are|is)\b/i.test(line) || /^sure\b/i.test(line) || /^subtasks?:?$/i.test(line)
      || /^(done|that'?s (it|all)|let me know|hope (this|that) helps|good luck|happy to help)\b/i.test(line)
    ) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
    if (out.length >= max) break;
  }
  return out;
}

export function localBreakdown(title: string): string[] {
  const subject = title.trim() || 'this task';
  return [
    `Clarify what “done” looks like for ${subject}`,
    'Gather the notes, links and materials you need',
    'Do a focused 25-minute first pass',
    'Review, tidy and mark it complete',
  ];
}

export function openTasksForContext(state: PlannerState, today: string, limit = 10): Task[] {
  const priorityRank: Record<Task['priority'], number> = { high: 0, medium: 1, low: 2 };
  return state.tasks
    .filter((task) => !task.done)
    .sort((a, b) => {
      const aDue = a.dueDate ?? '9999-12-31';
      const bDue = b.dueDate ?? '9999-12-31';
      if (aDue !== bDue) return aDue.localeCompare(bDue);
      return priorityRank[a.priority] - priorityRank[b.priority];
    })
    .slice(0, limit);
}

export function buildPlannerSnapshot(state: PlannerState, today: string): string {
  const openTasks = state.tasks.filter((t) => !t.done);
  const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today);
  const dueToday = openTasks.filter((t) => t.dueDate === today);
  const todayEvents = state.events.filter((e) => e.date === today).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  const activeGoals = state.goals.filter((g) => g.status === 'active');
  const lines: string[] = [];
  lines.push(`Today is ${today}. Timezone: ${state.settings.timezone}.`);
  lines.push(`Open tasks: ${openTasks.length} (${overdue.length} overdue, ${dueToday.length} due today).`);
  const focus = openTasksForContext(state, today, 8);
  if (focus.length) {
    lines.push('Top open tasks:');
    for (const task of focus) {
      const due = task.dueDate ? `${relativeDayLabel(task.dueDate, today)} (${task.dueDate})${task.dueTime ? ` ${task.dueTime}` : ''}` : 'no date';
      lines.push(`- ${task.title} [${task.priority} priority, ${due}${task.category ? `, ${task.category}` : ''}]`);
    }
  }
  if (todayEvents.length) {
    lines.push('Events today:');
    for (const event of todayEvents.slice(0, 6)) {
      lines.push(`- ${event.title}${event.startTime ? ` at ${event.startTime}` : ''}${event.endTime ? `–${event.endTime}` : ''}`);
    }
  }
  if (activeGoals.length) {
    lines.push(`Active goals: ${activeGoals.slice(0, 6).map((g) => `${g.title} (${g.progress}%)`).join('; ')}.`);
  }
  const routinesToday = state.routines.filter((r) => !r.archived).length;
  if (routinesToday) lines.push(`Active routines: ${routinesToday}.`);
  return lines.join('\n');
}

export function localAssistantReply(prompt: string, state: PlannerState, today: string): string {
  const text = prompt.toLowerCase();
  const openTasks = state.tasks.filter((t) => !t.done);
  const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today);
  const dueToday = openTasks.filter((t) => t.dueDate === today);
  const fixes = analyzeTaskFixes(state.tasks, today);

  if (/(tax|taxes|hmrc|irs|filing|receipt)/.test(text)) {
    return [
      'A calm way to tackle tax paperwork:',
      `1. Gather your income documents (payslips, invoices, statements).`,
      `2. Collect receipts and expense records for the year.`,
      `3. Check the filing deadline for your country and write it down as a reminder.`,
      `4. Book a short session with a qualified tax professional in your jurisdiction for anything you are unsure about.`,
      '',
      'This is general organising help, not professional tax advice — rules differ by country, so please confirm with a qualified local professional or your tax authority. Press "Break down a task" with something like "Organise tax paperwork" to add these as tasks.',
    ].join('\n');
  }

  if (/(fix|tidy|clean|overdue|resched|priorit)/.test(text)) {
    if (fixes.length === 0) {
      return `You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and no overdue or messy ones that need tidying. Nice. Pick the smallest next step and let the rest wait.`;
    }
    return [
      `I found ${fixes.length} gentle tidy-up${fixes.length === 1 ? '' : 's'} (built-in rules, works offline):`,
      ...fixes.slice(0, 6).map((fix) => `- ${fix.kind === 'reschedule' ? `Move “${fix.title}” from ${fix.from} to ${fix.to}` : `Tidy title “${fix.from}” → “${fix.to}”`}`),
      '',
      'Open the "Fix my tasks" panel above to apply any of these — nothing changes unless you choose it.',
    ].join('\n');
  }

  if (/(plan|today|day|focus|start|stuck|overwhelm|motivat|step)/.test(text)) {
    const top = [...overdue, ...dueToday].slice(0, 3);
    const firstEvent = [...state.events].filter((e) => e.date === today).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''))[0];
    const lines: string[] = ['Here is a gentle way to shape today:'];
    if (top.length) {
      lines.push(`1. Pick just one of these to touch first: ${top.map((t) => `“${t.title}”`).join(', ')}.`);
    } else {
      lines.push('1. Pick one small task — even ten focused minutes counts.');
    }
    if (firstEvent) lines.push(`2. Protect a little buffer before “${firstEvent.title}”${firstEvent.startTime ? ` at ${firstEvent.startTime}` : ''}.`);
    else lines.push('2. Pick a 25-minute window that suits your energy today.');
    lines.push('3. When it is done, note it in the Proof Log or tick it off — evidence helps more than pressure.');
    lines.push('');
    lines.push('No streaks to break and no guilt if the day goes sideways. You can also ask the free AI above when you are online.');
    return lines.join('\n');
  }

  if (/(break|subtask|steps|split)/.test(text)) {
    return 'Type the task in the "Break it down" box above and I will offer a few small steps. You can pick which ones to add as tasks — nothing gets added automatically.';
  }

  return [
    'I’m the built-in offline helper, so my answers are simple and rule-based.',
    `Right now you have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}, ${overdue.length} overdue and ${dueToday.length} due today.`,
    'While you are online, ask me anything and the free AI will answer. I can also help you tidy tasks, plan a gentle day, or draft steps for tax paperwork.',
  ].join('\n');
}
