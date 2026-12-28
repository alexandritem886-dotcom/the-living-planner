import type { PlannerState } from '../types';
import { formatShortDate } from './dates';

export interface SearchResult {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  path: string;
}

export function buildSearchIndex(state: PlannerState): SearchResult[] {
  const results: SearchResult[] = [];
  const add = (r: SearchResult) => results.push(r);

  for (const t of state.tasks) {
    add({ id: t.id, type: 'Task', title: t.title, subtitle: `${t.done ? 'Completed' : 'Open'}${t.dueDate ? ` · ${formatShortDate(t.dueDate)}` : ''}`, path: `/projects?tab=tasks&q=${encodeURIComponent(t.title)}` });
  }
  for (const e of state.events) {
    add({ id: e.id, type: 'Event', title: e.title, subtitle: `${formatShortDate(e.date)} · ${e.category}`, path: `/calendar?date=${e.date}` });
  }
  for (const r of state.routines) {
    add({ id: r.id, type: 'Routine', title: r.title, subtitle: r.category, path: `/routines?q=${encodeURIComponent(r.title)}` });
  }
  for (const g of state.goals) {
    add({ id: g.id, type: 'Goal', title: g.title, subtitle: `${g.category} · ${g.progress}%`, path: `/goals?open=${g.id}` });
  }
  for (const m of state.milestones) {
    const goal = state.goals.find((g) => g.id === m.goalId);
    add({ id: m.id, type: 'Milestone', title: m.title, subtitle: goal ? `Milestone for ${goal.title}` : 'Milestone', path: goal ? `/goals?open=${goal.id}` : '/goals' });
  }
  for (const p of state.projects) {
    add({ id: p.id, type: 'Project', title: p.title, subtitle: p.description || 'Project', path: `/projects/${p.id}` });
  }
  for (const j of state.journal) {
    add({ id: j.id, type: 'Journal', title: j.title || 'Untitled entry', subtitle: `${formatShortDate(j.date)} · ${j.type}`, path: `/journal?q=${encodeURIComponent(j.title || j.content.slice(0, 24))}` });
  }
  for (const p of state.proof) {
    add({ id: p.id, type: 'Proof', title: p.title, subtitle: `${formatShortDate(p.date)} · ${p.category}`, path: `/proof?q=${encodeURIComponent(p.title)}` });
  }
  for (const s of state.subjects) {
    add({ id: s.id, type: 'Subject', title: s.title, subtitle: `${s.category} · ${s.progress}%`, path: `/learning?subject=${s.id}` });
  }
  for (const r of state.resources) {
    add({ id: r.id, type: 'Resource', title: r.title, subtitle: `${r.type} · ${r.status.replace('_', ' ')}`, path: `/learning?tab=resources&q=${encodeURIComponent(r.title)}` });
  }
  for (const a of state.assignments) {
    add({ id: a.id, type: 'Assignment', title: a.title, subtitle: a.dueDate ? `Due ${formatShortDate(a.dueDate)}` : 'Assignment', path: `/learning?tab=assignments&q=${encodeURIComponent(a.title)}` });
  }
  for (const d of state.disciplines) {
    add({ id: d.id, type: 'Discipline', title: d.name, subtitle: 'Omniversity Atlas', path: `/atlas?discipline=${d.id}` });
  }
  for (const t of state.atlasTopics) {
    const d = state.disciplines.find((x) => x.id === t.disciplineId);
    add({ id: t.id, type: 'Atlas', title: t.title, subtitle: `${d?.name || 'Atlas'} · ${t.kind}`, path: `/atlas?discipline=${t.disciplineId}&topic=${t.id}` });
  }
  for (const r of state.reminders) {
    add({ id: r.id, type: 'Reminder', title: r.title, subtitle: `${formatShortDate(r.date)} · ${r.time}`, path: '/reminders' });
  }
  return results;
}

export function searchIndex(index: SearchResult[], query: string, limit = 24): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/);
  return index
    .map((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.type}`.toLowerCase();
      if (!terms.every((term) => haystack.includes(term))) return null;
      const title = item.title.toLowerCase();
      const score = title === q ? 0 : title.startsWith(q) ? 1 : title.includes(q) ? 2 : 3;
      return { item, score };
    })
    .filter((x): x is { item: SearchResult; score: number } => x !== null)
    .sort((a, b) => a.score - b.score || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((x) => x.item);
}
