import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { PlannerProvider } from '../context/PlannerContext';
import { ToastProvider } from '../context/ToastContext';
import { SyncProvider } from '../context/SyncContext';
import { UIProvider } from '../context/UIContext';
import { PwaProvider } from '../context/PwaContext';
import { createDefaultState } from '../lib/state';
import { pwaBridge } from '../lib/pwa';

function renderRoute(route: string) {
  const state = createDefaultState();
  state.settings.onboarded = true;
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

interface FakeInstallEvent extends Event {
  prompt: ReturnType<typeof vi.fn>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function createInstallEvent(outcome: 'accepted' | 'dismissed'): FakeInstallEvent {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as FakeInstallEvent;
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome, platform: 'web' });
  return event;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  pwaBridge.reset();
});

describe('progressive web app experience', () => {
  it('offers install controls when the browser signals installability and installs', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    expect(screen.queryByRole('button', { name: /install the living planner app/i })).toBeNull();

    const installEvent = createInstallEvent('accepted');
    act(() => {
      window.dispatchEvent(installEvent);
    });

    const installButton = await screen.findByRole('button', { name: /install the living planner app/i });
    await user.click(installButton);
    await waitFor(() => expect(installEvent.prompt).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('button', { name: /install the living planner app/i })).toBeNull());
    expect(await screen.findByText(/installing the living planner/i)).toBeInTheDocument();
  });

  it('shows an offline notice while disconnected and clears it when back online', async () => {
    const { container } = renderRoute('/');

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/you’re offline/i)).toBeInTheDocument();
    expect(container.textContent).toMatch(/saves as usual/i);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.queryByText(/you’re offline/i)).toBeNull());
  });

  it('shows online when the connectivity probe succeeds even if the browser wrongly reports offline', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/settings?tab=app');

    expect(await screen.findByText('Online')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(String(fetchMock.mock.calls[0][0])).toContain('ping.txt');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
    expect(screen.queryByText(/you’re offline/i)).toBeNull();
  });

  it('stays online when the browser reports a connection but the probe cannot complete', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/');

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText(/you’re offline/i)).toBeNull();
  });

  it('recovers online on resume without waiting for browser events', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/');

    expect(await screen.findByText(/you’re offline/i)).toBeInTheDocument();

    fetchMock.mockResolvedValue({ ok: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(screen.queryByText(/you’re offline/i)).toBeNull());
  });

  it('surfaces update and offline-ready notices from the service worker bridge and applies updates', async () => {
    const user = userEvent.setup();
    const updateHandler = vi.fn().mockResolvedValue(undefined);
    pwaBridge.setUpdateHandler(updateHandler);
    renderRoute('/');

    act(() => {
      pwaBridge.emit({ type: 'offline-ready' });
    });
    expect(await screen.findByText(/saved for offline use/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /dismiss offline notice/i }));
    await waitFor(() => expect(screen.queryByText(/saved for offline use/i)).toBeNull());

    act(() => {
      pwaBridge.emit({ type: 'need-refresh' });
    });
    expect(await screen.findByText(/a new version of the living planner is ready/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /refresh now/i }));
    await waitFor(() => expect(updateHandler).toHaveBeenCalledWith(true));

    await user.click(screen.getByRole('button', { name: /later/i }));
    await waitFor(() => expect(screen.queryByText(/a new version of the living planner is ready/i)).toBeNull());
  });

  it('renders the App & Offline settings tab with honest status when no service worker is available', async () => {
    renderRoute('/settings?tab=app');

    expect(await screen.findByRole('heading', { name: /the living planner as an app/i })).toBeInTheDocument();
    expect(screen.getByText('Open in browser')).toBeInTheDocument();
    expect(screen.getByText(/install from your browser/i)).toBeInTheDocument();
    expect(screen.getByText(/not registered in this session|not supported by this browser/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /daily planner/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /surprise drawer/i }).length).toBeGreaterThan(0);
  });

  it('checks for updates through the bridge when a registration is present', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    pwaBridge.setRegistration({ update } as unknown as ServiceWorkerRegistration);
    await expect(pwaBridge.checkForUpdate()).resolves.toBe(true);
    expect(update).toHaveBeenCalledTimes(1);

    pwaBridge.setRegistration(null);
    await expect(pwaBridge.checkForUpdate()).resolves.toBe(false);
  });
});
