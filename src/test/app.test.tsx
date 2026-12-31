import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { PlannerProvider } from '../context/PlannerContext';
import { ToastProvider } from '../context/ToastContext';
import { SyncProvider } from '../context/SyncContext';
import { UIProvider } from '../context/UIContext';
import { PwaProvider } from '../context/PwaContext';
import { createDefaultState } from '../lib/state';
import { STORAGE_KEY, type PlannerState } from '../types';
import { addDays, nowIso, todayInTimezone } from '../lib/dates';
import { ALL_NAV_ITEMS } from '../navigation';

function defaultStateForTests(): PlannerState {
  const state = createDefaultState();
  state.settings.onboarded = true;
  return state;
}

function renderApp(route: string, initialState?: PlannerState) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <PlannerProvider initialState={initialState ?? defaultStateForTests()}>
          <SyncProvider>
            <UIProvider>
              <PwaProvider>
                <App />
              </PwaProvider>
            </UIProvider>
          </SyncProvider>
        </PlannerProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

function buildSeededState(): PlannerState {
  const today = todayInTimezone('Africa/Lagos');
  const now = nowIso();
  const state = createDefaultState();
  state.settings.name = 'Ada';
  state.settings.onboarded = true;

  state.tasks = [
    {
      id: 't1', title: 'Draft diplomacy essay', done: false, dueDate: today, dueTime: '14:00',
      priority: 'high', category: 'University', projectId: 'p1', goalId: 'g1', createdAt: now,
    },
    {
      id: 't2', title: 'Already finished task', done: true, dueDate: addDays(today, -1),
      priority: 'medium', projectId: 'p1', completedAt: `${addDays(today, -1)}T12:00:00.000Z`, createdAt: now,
    },
  ];
  state.events = [
    {
      id: 'e1', title: 'International Relations lecture', date: today, startTime: '10:00', endTime: '12:00',
      category: 'University', kind: 'event', createdAt: now,
    },
  ];
  state.routines = [
    {
      id: 'r1', title: 'Morning stretch', category: 'Wellbeing',
      cadence: { type: 'daily', days: [], interval: 1 }, startDate: addDays(today, -5),
      color: '#c86a6a', archived: false, createdAt: now,
    },
  ];
  state.routineLogs = [
    { id: 'rl1', routineId: 'r1', date: addDays(today, -1), status: 'done', createdAt: now },
    { id: 'rl2', routineId: 'r1', date: today, status: 'done', createdAt: now },
    { id: 'rl3', routineId: 'r1', date: addDays(today, -2), status: 'skipped', createdAt: now },
  ];
  state.goals = [
    {
      id: 'g1', title: 'Reach French B1', description: 'Long-term language goal', category: 'French',
      horizon: 'multi-year', startDate: addDays(today, -30), targetDate: addDays(today, 400),
      status: 'active', progress: 40, color: '#7054a8', createdAt: now,
    },
  ];
  state.milestones = [
    { id: 'm1', goalId: 'g1', title: 'Finish A2 grammar', done: true, dueDate: addDays(today, -5) },
    { id: 'm2', goalId: 'g1', title: 'First conversation session', done: false, dueDate: addDays(today, 14) },
  ];
  state.projects = [
    {
      id: 'p1', title: 'Model African Union prep', description: 'Research and position paper', status: 'active',
      color: '#7054a8', goalId: 'g1', targetDate: addDays(today, 21), createdAt: now,
    },
  ];
  state.projectUpdates = [{ id: 'pu1', projectId: 'p1', text: 'Outlined the first section.', createdAt: now }];
  state.subjects = [
    { id: 'sub1', title: 'French', category: 'French', status: 'learning', progress: 35, color: '#c86a6a', createdAt: now },
  ];
  state.resources = [
    { id: 'res1', title: 'Le Petit Prince', type: 'book', status: 'in_progress', subjectId: 'sub1', createdAt: now },
  ];
  state.studySessions = [
    { id: 'ss1', subjectId: 'sub1', title: 'Vocabulary drill', date: today, minutes: 45, createdAt: now },
  ];
  state.assignments = [
    { id: 'as1', subjectId: 'sub1', title: 'Listening comprehension', dueDate: addDays(today, 3), status: 'todo', createdAt: now },
  ];
  state.disciplines = state.disciplines.map((d, index) =>
    index === 0 ? { ...d, id: 'disc-university' } : d,
  );
  state.atlasTopics = [
    {
      id: 'a1', disciplineId: 'disc-university', title: 'Diplomatic history', kind: 'subject', status: 'studying',
      theoryProgress: 30, practicalProgress: 20, createdAt: now, updatedAt: now,
    },
  ];
  state.journal = [
    {
      id: 'j1', date: today, title: 'Quiet morning pages', content: 'A slow, clear start to the day.',
      mood: 'calm', type: 'reflection', tags: ['morning'], isPrivate: true, createdAt: now, updatedAt: now,
    },
  ];
  state.proof = [
    {
      id: 'pr1', title: 'Finished first A2 module', description: 'Completed all exercises and review.',
      date: today, category: 'Academic', goalId: 'g1', projectId: 'p1', attachments: [], createdAt: now,
    },
  ];
  state.reminders = [
    { id: 'rem1', title: 'Call the language club', date: today, time: '18:00', done: false, createdAt: now },
  ];
  return state;
}

describe('application smoke tests', () => {
  it('renders every route without crashing or falling through to 404', async () => {
    const state = buildSeededState();
    const routes = [
      ...ALL_NAV_ITEMS.map((item) => item.to),
      '/projects/p1',
      '/settings?tab=schedule',
      '/settings?tab=themes',
      '/settings?tab=dashboard',
      '/settings?tab=data',
      '/settings?tab=app',
      '/settings?tab=cloud',
    ];

    for (const route of routes) {
      const { unmount } = renderApp(route, state);
      const headings = await screen.findAllByRole('heading', { level: 1 });
      expect(headings.length, `route ${route} should render at least one heading`).toBeGreaterThan(0);
      expect(screen.queryByText('Lost in the margins'), `route ${route} should not be a 404`).toBeNull();
      unmount();
    }
  }, 120000);

  it('shows a thoughtful 404 page for unknown routes', async () => {
    renderApp('/this-page-does-not-exist');
    expect(await screen.findByRole('heading', { level: 1, name: /lost in the margins/i })).toBeInTheDocument();
  });

  it('is honest that cloud sync is inactive without credentials', async () => {
    renderApp('/settings?tab=cloud');
    expect(await screen.findByText(/cloud sync is not active/i)).toBeInTheDocument();
    expect(screen.getByText(/fully usable without an account/i)).toBeInTheDocument();
  });

  it('adds a task through quick add, shows it on the dashboard, persists it and navigates to the daily planner', async () => {
    localStorage.clear();
    const user = userEvent.setup();
    renderApp('/');

    await user.click(await screen.findByRole('button', { name: /quick add/i }));
    const dialog = await screen.findByRole('dialog');
    const titleInput = within(dialog).getByPlaceholderText(/draft project outline/i);
    await user.type(titleInput, 'Finish scholarship application');
    await user.click(within(dialog).getByRole('button', { name: /add task/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // The new task shows up on the dashboard today list
    expect((await screen.findAllByText('Finish scholarship application')).length).toBeGreaterThan(0);

    // ...and is saved to localStorage after the debounce
    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEY);
      expect(raw).toBeTruthy();
      const saved = JSON.parse(raw!) as PlannerState;
      expect(saved.tasks.some((t) => t.title === 'Finish scholarship application')).toBe(true);
    });

    // Navigate with the sidebar to the Daily Planner and find it there
    const nav = screen.getByRole('navigation', { name: /primary navigation/i });
    await user.click(within(nav).getByRole('link', { name: /daily planner/i }));
    expect((await screen.findAllByRole('heading', { level: 1 })).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Finish scholarship application')).length).toBeGreaterThan(0);

    // Reloading from storage keeps the saved task
    const restored = createDefaultState();
    expect(restored.tasks).toHaveLength(0);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as PlannerState;
    expect(saved.tasks).toHaveLength(1);
  }, 30000);
});
