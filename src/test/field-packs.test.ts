import { describe, expect, it } from 'vitest';
import type { Task } from '../types';
import { createDefaultState, hydrateState, normalizeSettings } from '../lib/state';
import { applyFieldPack, hasPlannerData } from '../lib/fieldPacks';
import { FIELD_PACKS, getFieldPack } from '../data/fieldPacks';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Write outline',
    done: false,
    priority: 'medium',
    createdAt: '2027-01-01T08:00:00.000Z',
    ...overrides,
  };
}

function names(list: Array<{ name: string }>): string[] {
  return list.map((entry) => entry.name);
}

describe('field starter packs', () => {
  it('replaces the starter disciplines on an empty planner and marks onboarding complete', () => {
    const state = createDefaultState();
    expect(hasPlannerData(state)).toBe(false);

    const next = applyFieldPack(state, 'tech');
    expect(names(next.disciplines)).toEqual(names(getFieldPack('tech').disciplines));
    expect(next.disciplines).toHaveLength(10);
    expect(next.disciplines.every((d) => d.id && d.color && d.createdAt)).toBe(true);
    expect(next.settings.fieldPackId).toBe('tech');
    expect(next.settings.onboarded).toBe(true);
    // The original state is not mutated.
    expect(state.disciplines).toHaveLength(9);
    expect(state.settings.onboarded).toBe(false);
  });

  it('keeps the classic nine areas in the student pack', () => {
    const state = createDefaultState();
    const next = applyFieldPack(state, 'student');
    expect(names(next.disciplines)).toEqual([
      'University', 'Diplomacy', 'French', 'Mandarin', 'IT',
      'Public Speaking', 'Income / Financial', 'Omniversity', 'Personal Life',
    ]);
  });

  it('only appends missing areas once the planner has data and never deletes custom ones', () => {
    const state = createDefaultState();
    state.tasks = [makeTask()];
    state.disciplines = [
      ...state.disciplines,
      { id: 'custom-1', name: 'Pottery', description: 'Wheel throwing', color: '#c56b93', createdAt: '2027-01-01T00:00:00.000Z' },
    ];
    expect(hasPlannerData(state)).toBe(true);

    const next = applyFieldPack(state, 'business');
    const nextNames = names(next.disciplines);
    // Everything that already existed is still there, in the same order.
    expect(nextNames.slice(0, 10)).toEqual([...names(state.disciplines)]);
    expect(nextNames).toContain('Pottery');
    expect(nextNames).toContain('Entrepreneurship');
    expect(new Set(nextNames.map((n) => n.toLowerCase())).size).toBe(nextNames.length);
    expect(next.settings.fieldPackId).toBe('business');

    // Applying the same pack again changes nothing.
    const again = applyFieldPack({ ...state, disciplines: next.disciplines, settings: next.settings }, 'business');
    expect(again.disciplines).toBe(next.disciplines);
  });

  it('can set a name, keeps the existing one otherwise, and falls back for unknown packs', () => {
    const state = createDefaultState();
    state.settings.name = 'Ada';
    expect(applyFieldPack(state, 'general').settings.name).toBe('Ada');
    expect(applyFieldPack(state, 'general', { name: 'Chidi' }).settings.name).toBe('Chidi');

    const fallback = applyFieldPack(state, 'not-a-pack');
    expect(fallback.settings.fieldPackId).toBe('student');
    expect(fallback.disciplines).toHaveLength(9);
  });

  it('treats finance and progress entries as planner data', () => {
    const state = createDefaultState();
    state.financeTransactions = [{
      id: 'ft1', type: 'expense', amount: 12, category: 'Food', date: '2027-06-01', createdAt: '2027-06-01T00:00:00.000Z',
    }];
    expect(hasPlannerData(state)).toBe(true);
    state.financeTransactions = [];
    state.progressEntries = [{
      id: 'pe1', metricId: 'm1', date: '2027-06-01', value: 10, createdAt: '2027-06-01T00:00:00.000Z',
    }];
    expect(hasPlannerData(state)).toBe(true);
  });

  it('ships several broad packs with unique ids and non-empty disciplines', () => {
    const ids = FIELD_PACKS.map((pack) => pack.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(6);
    for (const pack of FIELD_PACKS) {
      expect(pack.disciplines.length).toBeGreaterThanOrEqual(8);
      expect(new Set(pack.disciplines.map((d) => d.name.toLowerCase())).size).toBe(pack.disciplines.length);
    }
  });
});

describe('settings and hydration for new installs', () => {
  it('creates defaults for currency, notifications, sound, onboarding and new collections', () => {
    const state = createDefaultState();
    expect(state.settings.currency).toBe('USD');
    expect(state.settings.reminderSound).toBe(true);
    expect(state.settings.browserNotifications).toBe(false);
    expect(state.settings.onboarded).toBe(false);
    expect(state.settings.fieldPackId).toBe('student');
    expect(state.financeTransactions).toEqual([]);
    expect(state.financeBudgets).toEqual([]);
    expect(state.progressMetrics).toEqual([]);
    expect(state.progressEntries).toEqual([]);
  });

  it('normalizes unknown currency and pack ids safely', () => {
    const s = normalizeSettings({ fieldPackId: 'law', currency: 'NGN' });
    expect(s.fieldPackId).toBe('law');
    expect(s.currency).toBe('NGN');

    const bad = normalizeSettings({ fieldPackId: 'astrology', currency: 'XYZ', reminderSound: 'yes' });
    expect(bad.fieldPackId).toBe('student');
    expect(bad.currency).toBe('USD');
    expect(bad.reminderSound).toBe(true);
  });

  it('does not interrupt returning users whose saved data predates onboarding', () => {
    const legacy = hydrateState({
      tasks: [makeTask()],
      settings: { name: 'Old User', timezone: 'Africa/Lagos' },
    });
    expect(legacy.settings.onboarded).toBe(true);
    expect(legacy.settings.name).toBe('Old User');

    const fresh = hydrateState({ settings: {} });
    expect(fresh.settings.onboarded).toBe(false);

    const explicitSkip = hydrateState({ tasks: [makeTask()], settings: { onboarded: false } });
    expect(explicitSkip.settings.onboarded).toBe(false);
  });
});
