import { z } from 'zod';
import { SCHEMA_VERSION, type PlannerState } from '../types';
import { hydrateState } from './state';
import { todayInTimezone } from './dates';

export const BACKUP_APP = 'the-living-planner';

const arrayKeys = [
  'tasks', 'events', 'routines', 'routineLogs', 'routineReschedules', 'goals', 'milestones',
  'projects', 'projectUpdates', 'weeklyPlans', 'monthlyPlans', 'yearlyPlans', 'dailyPlans',
  'subjects', 'resources', 'studySessions', 'assignments', 'disciplines', 'atlasTopics',
  'atlasConnections', 'journal', 'proof', 'reminders',
  'financeTransactions', 'financeBudgets', 'progressMetrics', 'progressEntries',
] as const;

const stateShape = z
  .object({
    settings: z.record(z.unknown()).optional(),
    ...Object.fromEntries(arrayKeys.map((key) => [key, z.array(z.unknown()).optional()])),
  })
  .passthrough();

const envelopeSchema = z
  .object({
    app: z.literal(BACKUP_APP),
    version: z.number().int().positive(),
    exportedAt: z.string().optional(),
    state: stateShape,
  })
  .passthrough();

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  state: PlannerState;
}

export function createBackup(state: PlannerState): BackupFile {
  return {
    app: BACKUP_APP,
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  };
}

export function serializeBackup(state: PlannerState): string {
  return JSON.stringify(createBackup(state), null, 2);
}

export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON. Please choose a Living Planner backup file.');
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('That file does not look like a Living Planner backup.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== BACKUP_APP) {
    throw new Error('This file was not exported by The Living Planner.');
  }
  const result = envelopeSchema.safeParse(obj);
  if (!result.success) {
    throw new Error('The backup is missing required planner data or has an unexpected format.');
  }
  if (result.data.version > SCHEMA_VERSION) {
    throw new Error('This backup was created by a newer version of the app. Update the app before importing it.');
  }
  const state = hydrateState(result.data.state);
  return {
    app: BACKUP_APP,
    version: result.data.version,
    exportedAt: result.data.exportedAt ?? new Date().toISOString(),
    state,
  };
}

export function backupSummary(state: PlannerState): Record<string, number> {
  return {
    tasks: state.tasks.length,
    events: state.events.length,
    routines: state.routines.length,
    goals: state.goals.length,
    projects: state.projects.length,
    journal: state.journal.length,
    proof: state.proof.length,
    learning: state.subjects.length + state.atlasTopics.length,
    finance: state.financeTransactions.length,
    progress: state.progressEntries.length,
  };
}

export function downloadBackup(state: PlannerState, timezone = 'Africa/Lagos'): void {
  const json = serializeBackup(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `living-planner-backup-${todayInTimezone(timezone)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
