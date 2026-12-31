import type { PlannerState } from '../types';
import { createPackDisciplines, getFieldPack } from '../data/fieldPacks';

const DATA_KEYS: Array<keyof PlannerState> = [
  'tasks', 'events', 'routines', 'routineLogs', 'routineReschedules', 'goals', 'milestones',
  'projects', 'projectUpdates', 'dailyPlans', 'weeklyPlans', 'monthlyPlans', 'yearlyPlans',
  'subjects', 'resources', 'studySessions', 'assignments', 'atlasTopics', 'atlasConnections',
  'journal', 'proof', 'reminders', 'financeTransactions', 'financeBudgets', 'progressMetrics', 'progressEntries',
];

export function hasPlannerData(state: PlannerState): boolean {
  return DATA_KEYS.some((key) => {
    const value = state[key];
    return Array.isArray(value) && value.length > 0;
  });
}

function mergeDisciplines(existing: PlannerState['disciplines'], packId: string): PlannerState['disciplines'] {
  const pack = getFieldPack(packId);
  const existingNames = new Set(existing.map((entry) => entry.name.trim().toLowerCase()));
  const missing = pack.disciplines.filter((entry) => !existingNames.has(entry.name.trim().toLowerCase()));
  if (missing.length === 0) return existing;
  const createdAt = new Date().toISOString();
  return [...existing, ...missing.map((entry) => ({ id: `disc-${packId}-${entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, ...entry, createdAt }))];
}

/**
 * Applies a field starter pack. On an empty planner this replaces the starter disciplines with the
 * pack's set; once the user has data, missing disciplines are appended and nothing is ever removed.
 */
export function applyFieldPack(
  state: PlannerState,
  packId: string,
  options: { replace?: boolean; name?: string } = {},
): { disciplines: PlannerState['disciplines']; settings: PlannerState['settings'] } {
  const replace = options.replace ?? !hasPlannerData(state);
  const nextDisciplines = replace ? createPackDisciplines(packId) : mergeDisciplines(state.disciplines, packId);
  return {
    disciplines: nextDisciplines,
    settings: {
      ...state.settings,
      fieldPackId: getFieldPack(packId).id,
      onboarded: true,
      name: options.name !== undefined ? options.name : state.settings.name,
    },
  };
}
