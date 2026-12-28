import type { PlannerState, SurpriseSettings } from '../types';
import { pickSurprise } from '../data/surprise';
import { nowIso, weekStartKey } from './dates';

export function surprisePeriodKey(frequency: SurpriseSettings['frequency'], today: string, weekStartsOn: 0 | 1): string {
  if (frequency === 'weekly') return weekStartKey(today, weekStartsOn);
  if (frequency === 'daily') return today;
  return 'anytime';
}

/** Ensures a period-appropriate prompt exists. Returns updated settings and whether a new prompt was drawn. */
export function ensureSurprisePrompt(
  state: PlannerState,
  today: string,
  options?: { categoryId?: string; force?: boolean },
): { settings: SurpriseSettings; drawn: boolean } {
  const surprise = state.settings.surprise;
  const periodKey = surprisePeriodKey(surprise.frequency, today, state.settings.weekStartsOn);
  const needsNewPeriod =
    surprise.frequency === 'daily' || surprise.frequency === 'weekly'
      ? !surprise.current || surprise.periodKey !== periodKey
      : false;

  if (!options?.force && !needsNewPeriod) {
    return { settings: surprise, drawn: false };
  }

  const prompt = pickSurprise(surprise, {
    categoryId: options?.categoryId,
    excludeId: surprise.current?.id,
  });
  if (!prompt) return { settings: surprise, drawn: false };

  const entry = {
    id: prompt.id,
    text: prompt.text,
    categoryId: prompt.categoryId,
    drawnAt: nowIso(),
  };
  return {
    drawn: true,
    settings: {
      ...surprise,
      current: entry,
      periodKey,
      history: [entry, ...surprise.history].slice(0, 60),
    },
  };
}
