import type { Discipline, WidgetId } from '../types';
import { makeId, nowIso } from '../lib/dates';

export const ACCENT_COLORS = [
  '#c56b93', '#8a6cc4', '#a87324', '#5f8a74', '#5574b8', '#c86a6a',
  '#b44f86', '#7d5a9e', '#3f8b7c', '#596a99', '#cc7d5e', '#9670c9',
];

export const STARTER_DISCIPLINES: Array<{ name: string; description: string; color: string }> = [
  { name: 'University', description: 'Courses, lectures, assignments and academic life.', color: '#8a6cc4' },
  { name: 'Diplomacy', description: 'International relations, negotiation and statecraft.', color: '#5574b8' },
  { name: 'French', description: 'Language, culture and conversation.', color: '#c56b93' },
  { name: 'Mandarin', description: 'Language, characters, tones and culture.', color: '#c86a6a' },
  { name: 'IT', description: 'Programming, systems, data and digital craft.', color: '#3f8b7c' },
  { name: 'Public Speaking', description: 'Voice, presence, rhetoric and storytelling.', color: '#cc7d5e' },
  { name: 'Income / Financial', description: 'Money skills, enterprise and financial literacy.', color: '#a87324' },
  { name: 'Omniversity', description: 'Wide-ranging interdisciplinary curiosity.', color: '#7d5a9e' },
  { name: 'Personal Life', description: 'Health, relationships, home and self-growth.', color: '#5f8a74' },
];

export function createStarterDisciplines(): Discipline[] {
  const createdAt = nowIso();
  return STARTER_DISCIPLINES.map((d) => ({ id: makeId('disc'), ...d, createdAt }));
}

export const DEFAULT_GOAL_CATEGORIES = [
  'University', 'Diplomacy', 'French', 'Mandarin', 'IT', 'Public Speaking',
  'Income / Financial', 'Omniversity', 'Personal Life', 'Career', 'Health', 'Creative', 'Other',
];

export const ROUTINE_CATEGORIES = ['Morning', 'Study', 'Wellbeing', 'Language', 'Evening', 'Spiritual', 'Work', 'Home', 'Focus'];

export const EVENT_CATEGORIES = [
  'University', 'Study', 'Class', 'Work', 'Meeting', 'Appointment', 'Personal', 'Health',
  'Social', 'Family', 'Career', 'Travel', 'Rest', 'Time block',
];

export const TASK_CATEGORIES = [
  'University', 'Diplomacy', 'French', 'Mandarin', 'IT', 'Public Speaking',
  'Income / Financial', 'Work', 'Career', 'Personal', 'Health', 'Home', 'Admin', 'Errands', 'Other',
];

export const FINANCE_EXPENSE_CATEGORIES = [
  'Food & Groceries', 'Transport', 'Rent & Housing', 'Utilities', 'Bills & Subscriptions',
  'Health', 'Education', 'Shopping', 'Family & Giving', 'Savings & Investments', 'Debt', 'Fun', 'Other',
];

export const FINANCE_INCOME_CATEGORIES = [
  'Salary', 'Freelance', 'Business', 'Gift', 'Investment', 'Refund', 'Other',
];

export const PROOF_CATEGORIES = [
  'Academic', 'Language', 'Skill', 'Project', 'Career', 'Personal', 'Award', 'Milestone', 'Other',
];

export const JOURNAL_TYPES: Array<{ value: 'reflection' | 'idea' | 'note' | 'gratitude' | 'dream'; label: string; emoji: string }> = [
  { value: 'reflection', label: 'Reflection', emoji: '🌙' },
  { value: 'idea', label: 'Idea', emoji: '💡' },
  { value: 'note', label: 'Note', emoji: '📝' },
  { value: 'gratitude', label: 'Gratitude', emoji: '🌷' },
  { value: 'dream', label: 'Dream', emoji: '✨' },
];

export const MOODS: Array<{ value: string; label: string; emoji: string }> = [
  { value: 'radiant', label: 'Radiant', emoji: '🌞' },
  { value: 'calm', label: 'Calm', emoji: '🍃' },
  { value: 'hopeful', label: 'Hopeful', emoji: '🌱' },
  { value: 'focused', label: 'Focused', emoji: '🎯' },
  { value: 'tender', label: 'Tender', emoji: '🌸' },
  { value: 'tired', label: 'Tired', emoji: '☁️' },
  { value: 'heavy', label: 'Heavy', emoji: '🌧️' },
  { value: 'restless', label: 'Restless', emoji: '🌪️' },
];

export const MOOD_MAP: Record<string, { label: string; emoji: string }> = Object.fromEntries(
  MOODS.map((m) => [m.value, { label: m.label, emoji: m.emoji }]),
);

export const WIDGET_META: Array<{ id: WidgetId; label: string; description: string }> = [
  { id: 'theme', label: 'Daily Theme', description: 'Today’s theme, message and reflection prompt' },
  { id: 'priorities', label: 'Today’s Priorities', description: 'Tasks due today and your chosen focus tasks' },
  { id: 'events', label: 'Upcoming Events', description: 'The next events on your calendar' },
  { id: 'routines', label: 'Routine Rhythm', description: 'Today’s routines and completion ring' },
  { id: 'goals', label: 'Goal Progress', description: 'Active goals with their current progress' },
  { id: 'weekly', label: 'Weekly Focus', description: 'This week’s intention and priorities' },
  { id: 'overview', label: 'Progress Overview', description: 'Tasks, routines and learning at a glance' },
  { id: 'surprise', label: 'Surprise Drawer', description: 'A gentle prompt waiting to be drawn' },
  { id: 'journal', label: 'Journal Nook', description: 'A quick reflection box and recent entries' },
  { id: 'shortcuts', label: 'Shortcuts', description: 'Quick links to your most-used spaces' },
];

export const DEFAULT_WIDGET_ORDER: WidgetId[] = [
  'theme', 'priorities', 'events', 'routines', 'goals', 'weekly', 'overview', 'surprise', 'journal', 'shortcuts',
];

export const PRIORITY_META: Record<string, { label: string; className: string }> = {
  high: { label: 'High', className: 'bg-rose-100 text-rose-700 border-rose-200' },
  medium: { label: 'Medium', className: 'bg-amber-100 text-amber-700 border-amber-200' },
  low: { label: 'Low', className: 'bg-sky-100 text-sky-700 border-sky-200' },
};

export const PROJECT_STATUS_META: Record<string, { label: string; className: string; dot: string }> = {
  planning: { label: 'Planning', className: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-400' },
  active: { label: 'In motion', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-400' },
  on_hold: { label: 'On hold', className: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-400' },
  completed: { label: 'Completed', className: 'bg-plum-100 text-plum-700 border-plum-200', dot: 'bg-plum-400' },
};

export const ATLAS_STATUS_META: Record<string, { label: string; className: string; dot: string }> = {
  unexplored: { label: 'Unexplored', className: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-300' },
  exploring: { label: 'Exploring', className: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-400' },
  studying: { label: 'Studying', className: 'bg-lilac-100 text-lilac-700 border-lilac-200', dot: 'bg-lilac-400' },
  completed: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-400' },
};

export const ATLAS_KIND_META: Record<string, { label: string; badge: string }> = {
  subject: { label: 'Subject', badge: 'bg-plum-100 text-plum-700' },
  subtopic: { label: 'Subtopic', badge: 'bg-blush-100 text-blush-600' },
  skill: { label: 'Skill', badge: 'bg-emerald-50 text-emerald-700' },
};

export const GOAL_HORIZON_META: Record<string, string> = {
  short: 'Short-term',
  yearly: 'Yearly',
  'multi-year': 'Multi-year',
};

export const WEEKDAY_OPTIONS = [
  { value: 1, label: 'Mon' }, { value: 2, label: 'Tue' }, { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' }, { value: 5, label: 'Fri' }, { value: 6, label: 'Sat' }, { value: 0, label: 'Sun' },
];
