import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, type Goal, type JournalEntry, type PlannerState, type Task } from '../types';
import {
  buildCloudPayload,
  createDefaultState,
  hydrateState,
  loadStateFromStorage,
  mergeCloudIntoLocal,
  normalizeDashboardPrefs,
  normalizeSettings,
} from '../lib/state';
import { BACKUP_APP, backupSummary, createBackup, parseBackup, serializeBackup } from '../lib/backup';
import { DEFAULT_WIDGET_ORDER, WIDGET_META } from '../data/constants';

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

function makeJournal(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    id: 'j1',
    date: '2027-01-02',
    title: 'A thought',
    content: 'Some words',
    type: 'reflection',
    tags: [],
    isPrivate: false,
    createdAt: '2027-01-02T08:00:00.000Z',
    updatedAt: '2027-01-02T08:00:00.000Z',
    ...overrides,
  };
}

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'g1',
    title: 'A goal',
    category: 'IT',
    horizon: 'multi-year',
    startDate: '2026-01-01',
    targetDate: '2030-12-31',
    status: 'active',
    progress: 20,
    color: '#c86a6a',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('default state and settings', () => {
  it('starts with editable defaults and the initial timezone', () => {
    const state = createDefaultState();
    expect(state.schemaVersion).toBe(1);
    expect(state.settings.timezone).toBe('Africa/Lagos');
    expect(state.settings.wakeTime).toBe('05:30');
    expect(state.settings.sleepTime).toBe('21:30');
    expect(state.settings.bufferStart).toBe('07:30');
    expect(state.settings.bufferEnd).toBe('18:30');
    expect(state.settings.bufferDays).toEqual([1, 2, 3, 4, 5]);
    expect(state.settings.weekStartsOn).toBe(1);
    expect(state.settings.themeMode).toBe('auto');
    expect(state.settings.name).toBe('');
    expect(state.tasks).toEqual([]);
    expect(state.journal).toEqual([]);

    const names = state.disciplines.map((d) => d.name);
    expect(names).toEqual([
      'University', 'Diplomacy', 'French', 'Mandarin', 'IT',
      'Public Speaking', 'Income / Financial', 'Omniversity', 'Personal Life',
    ]);
  });

  it('gives each default state its own discipline objects', () => {
    const a = createDefaultState();
    const b = createDefaultState();
    expect(a.disciplines).not.toBe(b.disciplines);
    expect(a.disciplines[0]).not.toBe(b.disciplines[0]);
    expect(a.disciplines.reduce((sum, d) => sum + d.name.length, 0))
      .toBe(b.disciplines.reduce((sum, d) => sum + d.name.length, 0));
  });

  it('normalizes invalid or partial settings safely', () => {
    const s = normalizeSettings({
      name: 'Ada',
      timezone: 'Mars/Olympus',
      themeMode: 'manual',
      manualThemeId: 'not-a-theme',
      weekStartsOn: 0,
      bufferDays: [1, 1, 9, -2, 3, 'x'],
      wakeTime: '06:15',
    });
    expect(s.name).toBe('Ada');
    expect(s.timezone).toBe('Africa/Lagos');
    expect(s.themeMode).toBe('manual');
    expect(s.manualThemeId).toBe('rose-quartz');
    expect(s.weekStartsOn).toBe(0);
    expect(s.bufferDays).toEqual([1, 3]);
    expect(s.wakeTime).toBe('06:15');
    expect(s.sleepTime).toBe('21:30');
  });

  it('keeps a valid custom timezone and theme', () => {
    const s = normalizeSettings({ timezone: 'Europe/Paris', themeMode: 'manual', manualThemeId: 'violet-ink' });
    expect(s.timezone).toBe('Europe/Paris');
    expect(s.manualThemeId).toBe('violet-ink');
  });

  it('normalizes dashboard widget preferences', () => {
    expect(normalizeDashboardPrefs(undefined)).toEqual({ order: DEFAULT_WIDGET_ORDER, hidden: [] });
    const partial = normalizeDashboardPrefs({ order: ['goals', 'goals', 'bogus'], hidden: ['journal', 'bad'] });
    expect(partial.order[0]).toBe('goals');
    expect(partial.order).toHaveLength(WIDGET_META.length);
    expect(new Set(partial.order).size).toBe(WIDGET_META.length);
    expect(partial.hidden).toEqual(['journal']);
  });

  it('hydrates partial saved data with missing collections and settings filled in', () => {
    const hydrated = hydrateState({ tasks: [makeTask()], settings: { name: 'Kemi' } });
    expect(hydrated.tasks).toHaveLength(1);
    expect(hydrated.settings.name).toBe('Kemi');
    expect(hydrated.settings.timezone).toBe('Africa/Lagos');
    expect(hydrated.goals).toEqual([]);
    expect(hydrated.routines).toEqual([]);
    expect(hydrated.disciplines.length).toBe(9);
    expect(hydrated.schemaVersion).toBe(1);

    expect(hydrateState(null).tasks).toEqual([]);
    expect(hydrateState('nonsense').tasks).toEqual([]);
  });

  it('loads from localStorage and falls back safely on corrupt data', () => {
    expect(loadStateFromStorage(STORAGE_KEY).settings.timezone).toBe('Africa/Lagos');
    localStorage.setItem(STORAGE_KEY, '{broken json');
    expect(loadStateFromStorage(STORAGE_KEY).tasks).toEqual([]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings: { name: 'Saved' }, tasks: [makeTask()] }));
    const loaded = loadStateFromStorage(STORAGE_KEY);
    expect(loaded.settings.name).toBe('Saved');
    expect(loaded.tasks).toHaveLength(1);
    localStorage.removeItem(STORAGE_KEY);
  });
});

describe('backup export and import', () => {
  it('creates and parses a valid backup round-trip', () => {
    const state = createDefaultState();
    state.settings.name = 'Ada';
    state.settings.timezone = 'Europe/London';
    state.tasks = [makeTask()];
    state.journal = [makeJournal()];
    state.goals = [makeGoal()];

    const backup = createBackup(state);
    expect(backup.app).toBe(BACKUP_APP);
    expect(backup.version).toBe(1);

    const parsed = parseBackup(serializeBackup(state));
    expect(parsed.app).toBe(BACKUP_APP);
    expect(parsed.state.settings.name).toBe('Ada');
    expect(parsed.state.settings.timezone).toBe('Europe/London');
    expect(parsed.state.tasks).toHaveLength(1);
    expect(parsed.state.journal).toHaveLength(1);
    expect(parsed.state.goals[0].title).toBe('A goal');
  });

  it('summarizes planner contents', () => {
    const state = createDefaultState();
    state.tasks = [makeTask(), makeTask({ id: 't2' })];
    state.journal = [makeJournal()];
    state.goals = [makeGoal()];
    state.subjects = [{ id: 's1', title: 'French', category: 'French', status: 'learning', progress: 10, color: '#000', createdAt: '' }];
    state.atlasTopics = [
      { id: 'a1', disciplineId: 'd1', title: 'Diplomacy', kind: 'subject', status: 'exploring', theoryProgress: 0, practicalProgress: 0, createdAt: '', updatedAt: '' },
    ];
    expect(backupSummary(state)).toEqual({
      tasks: 2, events: 0, routines: 0, goals: 1, projects: 0, journal: 1, proof: 0, learning: 2, finance: 0, progress: 0,
    });
  });

  it('rejects invalid files with clear messages', () => {
    expect(() => parseBackup('not json at all')).toThrow(/not valid JSON/i);
    expect(() => parseBackup('"just a string"')).toThrow(/does not look like/i);
    expect(() => parseBackup(JSON.stringify({ app: 'some-other-app', version: 1, state: {} }))).toThrow(/was not exported by The Living Planner/i);
    expect(() => parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1 }))).toThrow(/missing required planner data/i);
    expect(() => parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, state: { tasks: 'not-an-array' } }))).toThrow(/missing required planner data/i);
    expect(() => parseBackup(JSON.stringify({ app: BACKUP_APP, version: 99, state: {} }))).toThrow(/newer version/i);
  });
});

describe('cloud payload and merge safeguards', () => {
  it('strips private journal entries from the cloud payload', () => {
    const state = createDefaultState();
    state.journal = [
      makeJournal({ id: 'public', isPrivate: false }),
      makeJournal({ id: 'secret', isPrivate: true, title: 'Private thoughts' }),
    ];
    const payload = buildCloudPayload(state);
    expect(payload.journal.map((j) => j.id)).toEqual(['public']);
    // The local state itself is untouched
    expect(state.journal).toHaveLength(2);
  });

  it('merges a cloud snapshot while keeping local private journal and device preferences', () => {
    const local = createDefaultState();
    local.settings.name = 'Local Name';
    local.settings.browserNotifications = true;
    local.settings.reminderSound = false;
    local.settings.onboarded = true;
    local.settings.fieldPackId = 'tech';
    local.settings.currency = 'GBP';
    local.settings.dismissedAuto = ['task:t1:2027-01-01'];
    local.journal = [
      makeJournal({ id: 'local-private', isPrivate: true, content: 'Only on this device' }),
      makeJournal({ id: 'local-public-old', isPrivate: false }),
    ];
    local.tasks = [makeTask({ id: 'local-task' })];

    const remote = createDefaultState();
    remote.settings.name = 'Cloud Name';
    remote.settings.timezone = 'Asia/Tokyo';
    remote.settings.browserNotifications = false;
    remote.settings.dismissedAuto = [];
    remote.journal = [makeJournal({ id: 'remote-public', isPrivate: false })];
    remote.tasks = [makeTask({ id: 'remote-task', title: 'From cloud' })];

    const merged = mergeCloudIntoLocal(remote, local);
    expect(merged.settings.name).toBe('Cloud Name');
    expect(merged.settings.timezone).toBe('Asia/Tokyo');
    expect(merged.settings.browserNotifications).toBe(true);
    expect(merged.settings.reminderSound).toBe(false);
    expect(merged.settings.onboarded).toBe(true);
    expect(merged.settings.fieldPackId).toBe('tech');
    expect(merged.settings.currency).toBe('GBP');
    expect(merged.settings.dismissedAuto).toEqual(['task:t1:2027-01-01']);
    expect(merged.tasks.map((t) => t.id)).toEqual(['remote-task']);
    expect(merged.journal.map((j) => j.id)).toEqual(['remote-public', 'local-private']);
    expect(merged.disciplines.length).toBe(9);
  });

  it('keeps local starter disciplines when a cloud snapshot has none', () => {
    const local = createDefaultState();
    const remote: PlannerState = { ...createDefaultState(), disciplines: [] };
    const merged = mergeCloudIntoLocal(remote, local);
    expect(merged.disciplines).toBe(local.disciplines);
    expect(merged.disciplines.length).toBe(9);
  });
});
