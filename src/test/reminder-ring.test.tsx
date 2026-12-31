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
import { getZonedParts, nowIso } from '../lib/dates';
import { STORAGE_KEY, type PlannerState } from '../types';
import {
  NOTIFIED_KEY, SNOOZE_KEY, isSnoozed, parseSnoozes, readNotified, readSnoozes, reminderKey,
  serializeSnoozes, snoozeUntil, splitSnoozes, writeNotified, writeSnoozes,
} from '../lib/reminderRing';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  } as Storage;
}

describe('reminder ring helpers', () => {
  it('builds a stable key per reminder occurrence', () => {
    expect(reminderKey({ id: 'manual:r1', date: '2027-06-10', time: '18:00' })).toBe('manual:r1|2027-06-10|18:00');
  });

  it('snoozes for the requested minutes from now', () => {
    const now = new Date('2027-06-10T10:00:00.000Z');
    expect(snoozeUntil('k', 10, now)).toBe('2027-06-10T10:10:00.000Z');
    expect(snoozeUntil('k', 5, now)).toBe('2027-06-10T10:05:00.000Z');
  });

  it('parses snooze maps safely and drops garbage', () => {
    expect(parseSnoozes(null)).toEqual({});
    expect(parseSnoozes('not json')).toEqual({});
    expect(parseSnoozes('[]')).toEqual({});
    expect(parseSnoozes('"text"')).toEqual({});
    const parsed = parseSnoozes(JSON.stringify({ good: '2027-06-10T10:10:00.000Z', bad: 'soon', num: 5 }));
    expect(parsed).toEqual({ good: '2027-06-10T10:10:00.000Z' });
    expect(parseSnoozes(serializeSnoozes(parsed))).toEqual(parsed);
  });

  it('splits active snoozes from expired ones', () => {
    const now = new Date('2027-06-10T10:00:00.000Z');
    const map = {
      active: '2027-06-10T10:05:00.000Z',
      expired: '2027-06-10T09:55:00.000Z',
      exact: '2027-06-10T10:00:00.000Z',
    };
    const { active, expiredKeys } = splitSnoozes(map, now);
    expect(active).toEqual({ active: '2027-06-10T10:05:00.000Z' });
    expect(expiredKeys.sort()).toEqual(['exact', 'expired']);
    expect(isSnoozed(map, 'active', now)).toBe(true);
    expect(isSnoozed(map, 'expired', now)).toBe(false);
    expect(isSnoozed(map, 'missing', now)).toBe(false);
  });

  it('reads and writes snoozes and notified keys in storage', () => {
    const storage = memoryStorage();
    expect(readSnoozes(storage)).toEqual({});
    writeSnoozes({ a: '2027-06-10T10:10:00.000Z' }, storage);
    expect(storage.getItem(SNOOZE_KEY)).toContain('2027-06-10T10:10:00.000Z');
    expect(readSnoozes(storage)).toEqual({ a: '2027-06-10T10:10:00.000Z' });
    writeSnoozes({}, storage);
    expect(storage.getItem(SNOOZE_KEY)).toBeNull();

    writeNotified(['a', 'b', 'a'], storage);
    expect(readNotified(storage)).toEqual(['a', 'b']);
    storage.setItem(NOTIFIED_KEY, '{broken');
    expect(readNotified(storage)).toEqual([]);
    expect(readNotified(null)).toEqual([]);
    expect(readSnoozes(null)).toEqual({});
  });
});

function makeDueState(title: string, ring?: boolean): { state: PlannerState; key: string } {
  const tz = 'Africa/Lagos';
  const parts = getZonedParts(new Date(Date.now() - 60_000), tz);
  const state = createDefaultState();
  state.settings.onboarded = true;
  state.settings.reminderSound = true;
  state.settings.browserNotifications = false;
  state.reminders = [{
    id: 'rem-due', title, date: parts.dateKey, time: parts.time, done: false,
    ring, createdAt: nowIso(),
  }];
  return { state, key: `manual:rem-due|${parts.dateKey}|${parts.time}` };
}

function renderPlanner(state: PlannerState, route = '/reminders') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <PlannerProvider initialState={state}>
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

describe('gentle ringing reminder card', () => {
  it('shows a non-blocking nudge for a due reminder and can snooze it', async () => {
    localStorage.clear();
    const user = userEvent.setup();
    const { state, key } = makeDueState('Call the language club');
    renderPlanner(state);

    const card = await screen.findByRole('alertdialog', { name: /reminder: call the language club/i }, { timeout: 4500 });
    expect(card.textContent).toMatch(/a gentle nudge/i);
    expect(within(card).getByRole('button', { name: /mark done/i })).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: /snooze 10 min/i }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    const saved = readSnoozes();
    expect(saved[key]).toBeTruthy();
    expect(Date.parse(saved[key])).toBeGreaterThan(Date.now() + 9 * 60 * 1000);
    expect(screen.getByText(/snoozed for 10 minutes/i)).toBeInTheDocument();
  }, 15000);

  it('marks a manual reminder done from the card and keeps it done in storage', async () => {
    localStorage.clear();
    const user = userEvent.setup();
    const { state } = makeDueState('Submit the form');
    renderPlanner(state);

    const card = await screen.findByRole('alertdialog', { name: /reminder: submit the form/i }, { timeout: 4500 });
    await user.click(within(card).getByRole('button', { name: /mark done/i }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEY);
      expect(raw).toBeTruthy();
      const saved = JSON.parse(raw!) as PlannerState;
      expect(saved.reminders.find((r) => r.id === 'rem-due')?.done).toBe(true);
    });
  }, 15000);

  it('stays quiet for a reminder that opted out of ringing', async () => {
    localStorage.clear();
    const { state, key } = makeDueState('Quiet reminder', false);
    renderPlanner(state);

    await new Promise((resolve) => setTimeout(resolve, 2300));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // The reminder was still noticed (toast + notified bookkeeping), it just does not ring.
    expect(readNotified()).toContain(key);
  }, 15000);
});
