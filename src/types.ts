export type Priority = 'low' | 'medium' | 'high';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';
export type GoalHorizon = 'short' | 'yearly' | 'multi-year';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'archived';
export type AtlasStatus = 'unexplored' | 'exploring' | 'studying' | 'completed';
export type AtlasKind = 'subject' | 'subtopic' | 'skill';
export type JournalType = 'reflection' | 'idea' | 'note' | 'gratitude' | 'dream';
export type ResourceType = 'book' | 'course' | 'video' | 'article' | 'podcast' | 'other';
export type ResourceStatus = 'to_start' | 'in_progress' | 'completed';
export type AssignmentStatus = 'todo' | 'in_progress' | 'submitted' | 'done';
export type SubjectStatus = 'planned' | 'learning' | 'completed' | 'paused';
export type WidgetId =
  | 'theme'
  | 'priorities'
  | 'events'
  | 'routines'
  | 'goals'
  | 'weekly'
  | 'overview'
  | 'shortcuts'
  | 'surprise'
  | 'journal';

export interface Task {
  id: string;
  title: string;
  notes?: string;
  done: boolean;
  dueDate?: string;
  dueTime?: string;
  priority: Priority;
  category?: string;
  projectId?: string;
  goalId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PlannerEvent {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  category: string;
  location?: string;
  notes?: string;
  color?: string;
  kind: 'event' | 'block';
  createdAt: string;
}

export interface RoutineCadence {
  type: 'daily' | 'weekdays' | 'weekly' | 'interval';
  days: number[];
  interval: number;
}

export interface Routine {
  id: string;
  title: string;
  description?: string;
  category: string;
  cadence: RoutineCadence;
  timeOfDay?: string;
  startDate: string;
  color: string;
  archived: boolean;
  createdAt: string;
}

export interface RoutineLog {
  id: string;
  routineId: string;
  date: string;
  status: 'done' | 'skipped';
  note?: string;
  createdAt: string;
}

export interface RoutineReschedule {
  id: string;
  routineId: string;
  fromDate: string;
  toDate: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  title: string;
  description?: string;
  category: string;
  horizon: GoalHorizon;
  startDate: string;
  targetDate?: string;
  status: GoalStatus;
  progress: number;
  color: string;
  parentGoalId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface Milestone {
  id: string;
  goalId: string;
  title: string;
  done: boolean;
  dueDate?: string;
  completedAt?: string;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  color: string;
  goalId?: string;
  startDate?: string;
  targetDate?: string;
  createdAt: string;
}

export interface ProjectUpdate {
  id: string;
  projectId: string;
  text: string;
  createdAt: string;
}

export interface PriorityItem {
  id: string;
  text: string;
  done: boolean;
  goalId?: string;
}

export interface WeeklyPlan {
  weekStart: string;
  intention: string;
  priorities: PriorityItem[];
  review: { wins: string; challenges: string; lessons: string; nextWeek: string; rating: number };
  updatedAt: string;
}

export interface MonthlyPlan {
  month: string;
  intention: string;
  objectives: PriorityItem[];
  reflection: { wins: string; challenges: string; lessons: string; rating: number };
  updatedAt: string;
}

export interface YearlyPlan {
  year: number;
  vision: string;
  themeWords: string[];
  focusAreas: { id: string; title: string; note: string; progress: number }[];
  review: { wins: string; challenges: string; lessons: string; nextWeek?: string; rating: number };
  updatedAt: string;
}

export interface DailyPlan {
  date: string;
  intention: string;
  gratitude: string;
  reflection: string;
  priorityTaskIds: string[];
  updatedAt: string;
}

export interface StudySubject {
  id: string;
  title: string;
  category: string;
  description?: string;
  status: SubjectStatus;
  progress: number;
  color: string;
  createdAt: string;
}

export interface LearningResource {
  id: string;
  subjectId?: string;
  title: string;
  type: ResourceType;
  url?: string;
  status: ResourceStatus;
  notes?: string;
  createdAt: string;
}

export interface StudySession {
  id: string;
  subjectId?: string;
  title?: string;
  date: string;
  minutes: number;
  notes?: string;
  createdAt: string;
}

export interface Assignment {
  id: string;
  subjectId?: string;
  title: string;
  dueDate?: string;
  status: AssignmentStatus;
  notes?: string;
  createdAt: string;
}

export interface Discipline {
  id: string;
  name: string;
  description?: string;
  color: string;
  createdAt: string;
}

export interface AtlasTopic {
  id: string;
  disciplineId: string;
  parentId?: string;
  title: string;
  kind: AtlasKind;
  status: AtlasStatus;
  theoryProgress: number;
  practicalProgress: number;
  theoryNotes?: string;
  practicalNotes?: string;
  resourceNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AtlasConnection {
  id: string;
  fromId: string;
  toId: string;
  note?: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  content: string;
  mood?: string;
  type: JournalType;
  tags: string[];
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProofAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  storagePath?: string;
}

export interface ProofEntry {
  id: string;
  title: string;
  description: string;
  date: string;
  category: string;
  goalId?: string;
  projectId?: string;
  routineId?: string;
  attachments: ProofAttachment[];
  createdAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  date: string;
  time: string;
  note?: string;
  done: boolean;
  ring?: boolean;
  createdAt: string;
}

export interface FinanceTransaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  note?: string;
  date: string;
  createdAt: string;
}

export interface FinanceBudget {
  id: string;
  category: string;
  limit: number;
  createdAt: string;
}

export interface ProgressMetric {
  id: string;
  name: string;
  unit: string;
  target?: number;
  color: string;
  direction: 'increase' | 'decrease';
  createdAt: string;
}

export interface ProgressEntry {
  id: string;
  metricId: string;
  date: string;
  value: number;
  note?: string;
  createdAt: string;
}

export interface SurpriseCategory {
  id: string;
  name: string;
  emoji: string;
  builtin?: boolean;
}

export interface SurprisePrompt {
  id: string;
  categoryId: string;
  text: string;
}

export interface SurpriseSettings {
  frequency: 'off' | 'daily' | 'weekly' | 'anytime';
  activeCategoryIds: string[];
  customCategories: SurpriseCategory[];
  customPrompts: SurprisePrompt[];
  hiddenPromptIds: string[];
  favorites: { id: string; text: string; categoryId: string; addedAt: string }[];
  history: { id: string; text: string; categoryId: string; drawnAt: string }[];
  current?: { id: string; text: string; categoryId: string; drawnAt: string };
  periodKey?: string;
}

export interface DashboardPrefs {
  order: WidgetId[];
  hidden: WidgetId[];
}

export interface Settings {
  name: string;
  timezone: string;
  wakeTime: string;
  sleepTime: string;
  bufferStart: string;
  bufferEnd: string;
  bufferDays: number[];
  weekStartsOn: 0 | 1;
  themeMode: 'auto' | 'manual';
  manualThemeId: string;
  dashboard: DashboardPrefs;
  surprise: SurpriseSettings;
  browserNotifications: boolean;
  reminderSound: boolean;
  dismissedAuto: string[];
  onboarded: boolean;
  fieldPackId: string;
  currency: string;
}

export interface PlannerState {
  schemaVersion: number;
  updatedAt: string;
  settings: Settings;
  tasks: Task[];
  events: PlannerEvent[];
  routines: Routine[];
  routineLogs: RoutineLog[];
  routineReschedules: RoutineReschedule[];
  goals: Goal[];
  milestones: Milestone[];
  projects: Project[];
  projectUpdates: ProjectUpdate[];
  weeklyPlans: WeeklyPlan[];
  monthlyPlans: MonthlyPlan[];
  yearlyPlans: YearlyPlan[];
  dailyPlans: DailyPlan[];
  subjects: StudySubject[];
  resources: LearningResource[];
  studySessions: StudySession[];
  assignments: Assignment[];
  disciplines: Discipline[];
  atlasTopics: AtlasTopic[];
  atlasConnections: AtlasConnection[];
  journal: JournalEntry[];
  proof: ProofEntry[];
  reminders: Reminder[];
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  progressMetrics: ProgressMetric[];
  progressEntries: ProgressEntry[];
}

export type CollectionKey =
  | 'tasks'
  | 'events'
  | 'routines'
  | 'routineLogs'
  | 'routineReschedules'
  | 'goals'
  | 'milestones'
  | 'projects'
  | 'projectUpdates'
  | 'dailyPlans'
  | 'weeklyPlans'
  | 'monthlyPlans'
  | 'yearlyPlans'
  | 'subjects'
  | 'resources'
  | 'studySessions'
  | 'assignments'
  | 'disciplines'
  | 'atlasTopics'
  | 'atlasConnections'
  | 'journal'
  | 'proof'
  | 'reminders'
  | 'financeTransactions'
  | 'financeBudgets'
  | 'progressMetrics'
  | 'progressEntries';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'the-living-planner-state-v1';
