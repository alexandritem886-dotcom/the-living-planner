import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { pwaBridge } from '../lib/pwa';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type SwState = 'checking' | 'active' | 'inactive' | 'unsupported';
export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';
export type UpdateCheckResult = 'checked' | 'unsupported' | 'error';

interface PwaContextValue {
  isOnline: boolean;
  isInstalled: boolean;
  canInstall: boolean;
  isIos: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
  swState: SwState;
  swControlled: boolean;
  registerError: string | null;
  applyingUpdate: boolean;
  install: () => Promise<InstallOutcome>;
  applyUpdate: () => Promise<void>;
  dismissNeedRefresh: () => void;
  dismissOfflineReady: () => void;
  checkForUpdate: () => Promise<UpdateCheckResult>;
}

const PwaContext = createContext<PwaContextValue | null>(null);

const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;
const VISIBILITY_CHECK_INTERVAL = 5 * 60 * 1000;
const CONNECTIVITY_PROBE_INTERVAL = 30 * 1000;
const CONNECTIVITY_PROBE_TIMEOUT = 5 * 1000;

function standaloneNow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  } catch {
    // fall through to iOS flag
  }
  return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function iosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const touchMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  return /iPad|iPhone|iPod/.test(ua) || touchMac;
}

function swSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const [isInstalled, setIsInstalled] = useState(standaloneNow);
  const [canInstall, setCanInstall] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [swState, setSwState] = useState<SwState>(() => (swSupported() ? 'checking' : 'unsupported'));
  const [swControlled, setSwControlled] = useState(() => swSupported() && Boolean(navigator.serviceWorker.controller));
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const lastUpdateCheckRef = useRef(0);
  const probeSeqRef = useRef(0);

  const refreshSwState = useCallback(async () => {
    if (!swSupported()) {
      setSwState('unsupported');
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setSwState((current) => (current === 'active' ? current : 'inactive'));
        return;
      }
      setSwState(registration.active ? 'active' : 'checking');
    } catch {
      setSwState((current) => (current === 'active' ? current : 'inactive'));
    }
  }, []);

  // navigator.onLine can stay false or miss events inside installed PWAs, so a real network probe has the final say.
  const probeConnection = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    const seq = ++probeSeqRef.current;
    let timer: number | undefined;
    try {
      const controller = new AbortController();
      timer = window.setTimeout(() => controller.abort(), CONNECTIVITY_PROBE_TIMEOUT);
      const response = await fetch(`${import.meta.env.BASE_URL}ping.txt?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (seq !== probeSeqRef.current) return;
      if (response.ok) setIsOnline(true);
      else if (navigator.onLine === false) setIsOnline(false);
    } catch {
      if (seq !== probeSeqRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) setIsOnline(false);
    } finally {
      if (timer !== undefined) window.clearTimeout(timer);
    }
  }, []);

  // Connectivity
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      void probeConnection();
    };
    const goOffline = () => {
      setIsOnline(false);
      void probeConnection();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void probeConnection();
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('pageshow', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    void probeConnection();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void probeConnection();
    }, CONNECTIVITY_PROBE_INTERVAL);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('pageshow', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [probeConnection]);

  // Install prompt
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      promptRef.current = null;
      setCanInstall(false);
      setIsInstalled(true);
    };
    const onDisplayMode = () => setIsInstalled(standaloneNow());

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    let media: MediaQueryList | null = null;
    try {
      media = window.matchMedia?.('(display-mode: standalone)') ?? null;
      media?.addEventListener?.('change', onDisplayMode);
    } catch {
      media = null;
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      media?.removeEventListener?.('change', onDisplayMode);
    };
  }, []);

  // Service worker lifecycle bridge
  useEffect(() => {
    const unsubscribe = pwaBridge.subscribe((event) => {
      if (event.type === 'need-refresh') setNeedRefresh(true);
      else if (event.type === 'offline-ready') setOfflineReady(true);
      else if (event.type === 'registered') {
        setRegisterError(null);
        void refreshSwState();
      } else if (event.type === 'register-error') {
        setRegisterError(event.message);
        setSwState((current) => (current === 'active' ? current : 'inactive'));
      }
    });

    if (!swSupported()) {
      setSwState('unsupported');
      return unsubscribe;
    }

    let cancelled = false;
    navigator.serviceWorker.ready
      .then((registration) => {
        if (cancelled) return;
        setSwState(registration.active ? 'active' : 'checking');
      })
      .catch(() => {
        if (!cancelled) setSwState((current) => (current === 'active' ? current : 'inactive'));
      });

    const onControllerChange = () => setSwControlled(true);
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    // In dev or unsupported contexts no worker registers; settle on "inactive" instead of spinning forever.
    const settle = window.setTimeout(() => {
      if (cancelled) return;
      void refreshSwState();
    }, 2200);

    return () => {
      cancelled = true;
      window.clearTimeout(settle);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      unsubscribe();
    };
  }, [refreshSwState]);

  // Periodic update checks while online
  useEffect(() => {
    if (swState !== 'active') return;
    const runCheck = () => {
      if (!navigator.onLine) return;
      const now = Date.now();
      if (now - lastUpdateCheckRef.current < VISIBILITY_CHECK_INTERVAL) return;
      lastUpdateCheckRef.current = now;
      pwaBridge.checkForUpdate().catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    const timer = window.setInterval(runCheck, UPDATE_CHECK_INTERVAL);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [swState]);

  const install = useCallback(async (): Promise<InstallOutcome> => {
    const event = promptRef.current;
    if (!event) return 'unavailable';
    try {
      await event.prompt();
      const choice = await event.userChoice;
      promptRef.current = null;
      setCanInstall(false);
      if (choice.outcome === 'accepted') setIsInstalled(true);
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    setApplyingUpdate(true);
    try {
      await pwaBridge.applyUpdate();
    } finally {
      setApplyingUpdate(false);
    }
  }, []);

  const checkForUpdate = useCallback(async (): Promise<UpdateCheckResult> => {
    try {
      const supported = await pwaBridge.checkForUpdate();
      lastUpdateCheckRef.current = Date.now();
      return supported ? 'checked' : 'unsupported';
    } catch {
      return 'error';
    }
  }, []);

  const dismissNeedRefresh = useCallback(() => setNeedRefresh(false), []);
  const dismissOfflineReady = useCallback(() => setOfflineReady(false), []);

  const value = useMemo<PwaContextValue>(
    () => ({
      isOnline,
      isInstalled,
      canInstall: canInstall && !isInstalled,
      isIos: iosDevice(),
      needRefresh,
      offlineReady,
      swState,
      swControlled,
      registerError,
      applyingUpdate,
      install,
      applyUpdate,
      dismissNeedRefresh,
      dismissOfflineReady,
      checkForUpdate,
    }),
    [
      isOnline, isInstalled, canInstall, needRefresh, offlineReady, swState, swControlled,
      registerError, applyingUpdate, install, applyUpdate, dismissNeedRefresh, dismissOfflineReady,
      checkForUpdate,
    ],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error('usePwa must be used inside PwaProvider');
  return ctx;
}
