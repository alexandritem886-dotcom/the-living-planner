import {
  SCHEMA_VERSION,
  type DashboardPrefs,
  type PlannerState,
  type Settings,
  type SurpriseSettings,
  type WidgetId,
} from '../types';
import { createStarterDisciplines, DEFAULT_WIDGET_ORDER, WIDGET_META } from '../data/constants';
import { defaultSurpriseSettings } from '../data/surprise';
import { THEME_MAP } from '../data/themes';
import { isValidTimezone, nowIso } from './dates';

const WIDGET_IDS = WIDGET_META.map((w) => w.id);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumberArray(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) return fallback;
  const nums = value.filter((v): v is number => typeof v === 'number' && v >= 0 && v <= 6);
  return Array.from(new Set(nums));
}

export function normalizeDashboardPrefs(raw: unknown): DashboardPrefs {
  const obj = isRecord(raw) ? raw : {};
  const rawOrder = Array.isArray(obj.order) ? obj.order.filter((v): v is WidgetId => WIDGET_IDS.includes(v as WidgetId)) : [];
  const order = Array.from(new Set([...rawOrder, ...DEFAULT_WIDGET_ORDER]));
  const hidden = Array.isArray(obj.hidden)
    ? Array.from(new Set(obj.hidden.filter((v): v is WidgetId => WIDGET_IDS.includes(v as WidgetId))))
    : [];
  return { order, hidden };
}

function normalizeSurprise(raw: unknown): SurpriseSettings {
  const base = defaultSurpriseSettings();
  if (!isRecord(raw)) return base;
  const frequency = ['off', 'daily', 'weekly', 'anytime'].includes(String(raw.frequency))
    ? (raw.frequency as SurpriseSettings['frequency'])
    : base.frequency;
  return {
    frequency,
    activeCategoryIds: asArray<string>(raw.activeCategoryIds, base.activeCategoryIds).filter((id) => typeof id === 'string'),
    customCategories: asArray(raw.customCategories, []).filter(isRecord) as unknown as SurpriseSettings['customCategories'],
    customPrompts: asArray(raw.customPrompts, []).filter(isRecord) as unknown as SurpriseSettings['customPrompts'],
    hiddenPromptIds: asArray<string>(raw.hiddenPromptIds, []).filter((id) => typeof id === 'string'),
    favorites: asArray(raw.favorites, []).filter(isRecord) as unknown as SurpriseSettings['favorites'],
    history: asArray(raw.history, []).filter(isRecord) as unknown as SurpriseSettings['history'],
    current: isRecord(raw.current) ? (raw.current as unknown as SurpriseSettings['current']) : undefined,
    periodKey: typeof raw.periodKey === 'string' ? raw.periodKey : undefined,
  };
}

export function normalizeSettings(raw: unknown): Settings {
  const obj = isRecord(raw) ? raw : {};
  const timezone = typeof obj.timezone === 'string' && isValidTimezone(obj.timezone) ? obj.timezone : 'Africa/Lagos';
  const themeMode = obj.themeMode === 'manual' ? 'manual' : 'auto';
  const manualThemeId = typeof obj.manualThemeId === 'string' && THEME_MAP[obj.manualThemeId] ? obj.manualThemeId : 'rose-quartz';
  const weekStartsOn: 0 | 1 = obj.weekStartsOn === 0 ? 0 : 1;
  const bufferDays = Array.isArray(obj.bufferDays) ? asNumberArray(obj.bufferDays, [1, 2, 3, 4, 5]) : [1, 2, 3, 4, 5];
  return {
    name: asString(obj.name, ''),
    timezone,
    wakeTime: asString(obj.wakeTime, '05:30'),
    sleepTime: asString(obj.sleepTime, '21:30'),
    bufferStart: asString(obj.bufferStart, '07:30'),
    bufferEnd: asString(obj.bufferEnd, '18:30'),
    bufferDays,
    weekStartsOn,
    themeMode,
    manualThemeId,
    dashboard: normalizeDashboardPrefs(obj.dashboard),
    surprise: normalizeSurprise(obj.surprise),
    browserNotifications: asBoolean(obj.browserNotifications, false),
    dismissedAuto: asArray<string>(obj.dismissedAuto, []).filter((x) => typeof x === 'string'),
  };
}

export function createDefaultState(): PlannerState {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: nowIso(),
    settings: normalizeSettings({}),
    tasks: [],
    events: [],
    routines: [],
    routineLogs: [],
    routineReschedules: [],
    goals: [],
    milestones: [],
    projects: [],
    projectUpdates: [],
    weeklyPlans: [],
    monthlyPlans: [],
    yearlyPlans: [],
    dailyPlans: [],
    subjects: [],
    resources: [],
    studySessions: [],
    assignments: [],
    disciplines: createStarterDisciplines(),
    atlasTopics: [],
    atlasConnections: [],
    journal: [],
    proof: [],
    reminders: [],
  };
}

export function hydrateState(raw: unknown): PlannerState {
  const base = createDefaultState();
  if (!isRecord(raw)) return base;
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: asString(raw.updatedAt, base.updatedAt),
    settings: normalizeSettings(raw.settings),
    tasks: asArray(raw.tasks, []),
    events: asArray(raw.events, []),
    routines: asArray(raw.routines, []),
    routineLogs: asArray(raw.routineLogs, []),
    routineReschedules: asArray(raw.routineReschedules, []),
    goals: asArray(raw.goals, []),
    milestones: asArray(raw.milestones, []),
    projects: asArray(raw.projects, []),
    projectUpdates: asArray(raw.projectUpdates, []),
    weeklyPlans: asArray(raw.weeklyPlans, []),
    monthlyPlans: asArray(raw.monthlyPlans, []),
    yearlyPlans: asArray(raw.yearlyPlans, []),
    dailyPlans: asArray(raw.dailyPlans, []),
    subjects: asArray(raw.subjects, []),
    resources: asArray(raw.resources, []),
    studySessions: asArray(raw.studySessions, []),
    assignments: asArray(raw.assignments, []),
    disciplines: asArray(raw.disciplines, base.disciplines),
    atlasTopics: asArray(raw.atlasTopics, []),
    atlasConnections: asArray(raw.atlasConnections, []),
    journal: asArray(raw.journal, []),
    proof: asArray(raw.proof, []),
    reminders: asArray(raw.reminders, []),
  };
}

export function loadStateFromStorage(storageKey: string): PlannerState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return createDefaultState();
    return hydrateState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

/** Cloud payload excludes journal entries marked private so they never leave the device. */
export function buildCloudPayload(state: PlannerState): PlannerState {
  return {
    ...state,
    journal: state.journal.filter((entry) => !entry.isPrivate),
  };
}

/** Merge a cloud snapshot back while preserving local private journal entries. */
export function mergeCloudIntoLocal(remote: PlannerState, local: PlannerState): PlannerState {
  const privateEntries = local.journal.filter((entry) => entry.isPrivate);
  return {
    ...remote,
    settings: {
      ...remote.settings,
      browserNotifications: local.settings.browserNotifications,
      dismissedAuto: local.settings.dismissedAuto,
    },
    disciplines: remote.disciplines.length ? remote.disciplines : local.disciplines,
    journal: [...remote.journal, ...privateEntries],
    schemaVersion: SCHEMA_VERSION,
  };
}
