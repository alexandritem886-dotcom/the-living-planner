import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { SCHEMA_VERSION, type PlannerState } from '../types';
import { usePlanner } from './PlannerContext';
import {
  clearRuntimeConfig,
  friendlySupabaseError,
  getSupabaseClient,
  getSupabaseConfig,
  resetSupabaseClientCache,
  writeRuntimeConfig,
  type SupabaseConfig,
} from '../lib/supabase';
import { buildCloudPayload, hydrateState, mergeCloudIntoLocal } from '../lib/state';

export type SyncStatus =
  | 'local'
  | 'signed_out'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'offline'
  | 'conflict'
  | 'error';

export interface SyncConflict {
  remoteUpdatedAt: string;
  remoteState: PlannerState;
}

interface SyncMeta {
  userId: string;
  lastSyncedLocal: string;
  lastRemote: string;
}

interface SyncContextValue {
  configured: boolean;
  configSource?: 'env' | 'local';
  session: Session | null;
  userEmail: string | null;
  status: SyncStatus;
  error: string | null;
  lastSyncedAt: string | null;
  unsynced: boolean;
  conflict: SyncConflict | null;
  signIn: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  resolveConflict: (choice: 'local' | 'remote') => Promise<void>;
  configure: (url: string, key: string) => void;
  disconnect: () => void;
}

const META_KEY = 'the-living-planner-sync-meta-v1';
const SyncContext = createContext<SyncContextValue | null>(null);

function readMeta(userId: string): SyncMeta | null {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncMeta;
    if (parsed.userId !== userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Sync metadata is non-critical; if storage is full the next sync will ask again.
  }
}

function hasUserData(state: PlannerState): boolean {
  return [
    state.tasks, state.events, state.routines, state.goals, state.projects,
    state.weeklyPlans, state.monthlyPlans, state.yearlyPlans, state.dailyPlans,
    state.subjects, state.resources, state.studySessions, state.assignments,
    state.atlasTopics, state.journal, state.proof, state.reminders,
    state.financeTransactions, state.financeBudgets, state.progressMetrics, state.progressEntries,
  ].some((list) => list.length > 0) || Boolean(state.settings.name.trim());
}

interface SnapshotRow {
  data: unknown;
  updated_at: string;
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { state, replaceState } = usePlanner();
  const [config, setConfig] = useState<SupabaseConfig | null>(() => getSupabaseConfig());
  const [session, setSession] = useState<Session | null>(null);
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [status, setStatus] = useState<SyncStatus>(config ? 'signed_out' : 'local');
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [conflict, setConflict] = useState<SyncConflict | null>(null);

  const client = useMemo<SupabaseClient | null>(() => {
    if (!config) return null;
    return getSupabaseClient();
  }, [config]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const sessionRef = useRef<Session | null>(session);
  sessionRef.current = session;
  const conflictRef = useRef<SyncConflict | null>(conflict);
  conflictRef.current = conflict;
  const syncingRef = useRef(false);

  const applyMeta = useCallback((next: SyncMeta) => {
    writeMeta(next);
    setMeta(next);
    setLastSyncedAt(next.lastRemote);
  }, []);

  useEffect(() => {
    if (!client) {
      setSession(null);
      setMeta(null);
      setStatus('local');
      setLastSyncedAt(null);
      setError(null);
      return;
    }
    let active = true;
    client.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        if (data.session) {
          const m = readMeta(data.session.user.id);
          setMeta(m);
          setLastSyncedAt(m?.lastRemote ?? null);
        } else {
          setStatus('signed_out');
        }
      })
      .catch(() => {
        if (active) setStatus('signed_out');
      });
    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession) {
        setMeta(null);
        setLastSyncedAt(null);
        setConflict(null);
        setStatus('signed_out');
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [client]);

  const pushLocal = useCallback(
    async (activeClient: SupabaseClient, user: User, local: PlannerState) => {
      const payload = buildCloudPayload(local);
      const stamp = new Date().toISOString();
      const { data, error: pushError } = await activeClient
        .from('planner_snapshots')
        .upsert(
          { user_id: user.id, data: payload, schema_version: SCHEMA_VERSION, updated_at: stamp },
          { onConflict: 'user_id' },
        )
        .select('updated_at')
        .single();
      if (pushError) throw pushError;
      const remoteStamp = (data as { updated_at?: string } | null)?.updated_at ?? stamp;
      applyMeta({ userId: user.id, lastSyncedLocal: local.updatedAt, lastRemote: remoteStamp });
    },
    [applyMeta],
  );

  const applyRemote = useCallback(
    (remoteState: PlannerState, remoteUpdatedAt: string, user: User) => {
      const local = stateRef.current;
      const merged = mergeCloudIntoLocal({ ...remoteState, updatedAt: remoteUpdatedAt }, local);
      merged.updatedAt = remoteUpdatedAt;
      replaceState(merged, { keepUpdatedAt: true });
      applyMeta({ userId: user.id, lastSyncedLocal: remoteUpdatedAt, lastRemote: remoteUpdatedAt });
    },
    [applyMeta, replaceState],
  );

  const runSync = useCallback(async () => {
    if (!client || syncingRef.current || conflictRef.current) return;
    const user = sessionRef.current?.user;
    if (!user) {
      setStatus('signed_out');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline');
      return;
    }
    syncingRef.current = true;
    setStatus('syncing');
    setError(null);
    try {
      const local = stateRef.current;
      const localMeta = readMeta(user.id);
      const { data: row, error: fetchError } = await client
        .from('planner_snapshots')
        .select('data, updated_at')
        .eq('user_id', user.id)
        .maybeSingle();
      if (fetchError) throw fetchError;

      if (!row) {
        await pushLocal(client, user, local);
        setMeta(readMeta(user.id));
        setStatus('synced');
        return;
      }

      const snapshot = row as SnapshotRow;
      const remoteUpdatedAt = snapshot.updated_at;
      const localUpdatedAt = local.updatedAt;
      const localDirty = !localMeta || localMeta.lastSyncedLocal !== localUpdatedAt;
      const remoteChanged = !localMeta || localMeta.lastRemote !== remoteUpdatedAt;

      if (!localDirty && !remoteChanged) {
        setMeta(localMeta);
        setLastSyncedAt(remoteUpdatedAt);
        setStatus('synced');
        return;
      }

      if (!localDirty && remoteChanged) {
        applyRemote(hydrateState(snapshot.data), remoteUpdatedAt, user);
        setStatus('synced');
        return;
      }

      if (!localMeta && !hasUserData(local)) {
        applyRemote(hydrateState(snapshot.data), remoteUpdatedAt, user);
        setStatus('synced');
        return;
      }

      if (localDirty && !remoteChanged) {
        await pushLocal(client, user, local);
        setStatus('synced');
        return;
      }

      conflictRef.current = { remoteUpdatedAt, remoteState: hydrateState(snapshot.data) };
      setConflict(conflictRef.current);
      setStatus('conflict');
    } catch (err) {
      setError(friendlySupabaseError(err));
      setStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
    } finally {
      syncingRef.current = false;
    }
  }, [applyRemote, client, pushLocal]);

  useEffect(() => {
    if (!client) return;
    if (!session) {
      setStatus('signed_out');
      return;
    }
    const user = session.user;
    const m = readMeta(user.id);
    setMeta(m);
    setLastSyncedAt(m?.lastRemote ?? null);
    void runSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, session?.user.id]);

  useEffect(() => {
    if (!client || !session || conflict) return;
    if (meta && meta.lastSyncedLocal === state.updatedAt) return;
    const timer = window.setTimeout(() => {
      void runSync();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [client, session, conflict, meta, state.updatedAt, runSync]);

  useEffect(() => {
    if (!client) return;
    const onOnline = () => {
      if (sessionRef.current) void runSync();
    };
    const onOffline = () => {
      if (sessionRef.current) setStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [client, runSync]);

  const signIn = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      if (!client) return { ok: false, message: 'Cloud sync is not configured yet.' };
      const clean = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        return { ok: false, message: 'Enter a valid email address.' };
      }
      try {
        const { error: authError } = await client.auth.signInWithOtp({
          email: clean,
          options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}settings?tab=cloud` },
        });
        if (authError) return { ok: false, message: friendlySupabaseError(authError) };
        return { ok: true, message: 'Magic link sent. Open it on this device to finish signing in.' };
      } catch (err) {
        return { ok: false, message: friendlySupabaseError(err) };
      }
    },
    [client],
  );

  const signOut = useCallback(async () => {
    if (!client) return;
    try {
      await client.auth.signOut();
    } catch {
      // Local session is cleared regardless.
    }
    setSession(null);
    setMeta(null);
    setConflict(null);
    conflictRef.current = null;
    setStatus('signed_out');
    setError(null);
  }, [client]);

  const syncNow = useCallback(async () => {
    await runSync();
  }, [runSync]);

  const resolveConflict = useCallback(
    async (choice: 'local' | 'remote') => {
      if (!client || !sessionRef.current) return;
      const activeConflict = conflictRef.current;
      if (!activeConflict) return;
      conflictRef.current = null;
      setConflict(null);
      syncingRef.current = true;
      setStatus('syncing');
      setError(null);
      try {
        const user = sessionRef.current.user;
        if (choice === 'remote') {
          applyRemote(activeConflict.remoteState, activeConflict.remoteUpdatedAt, user);
        } else {
          await pushLocal(client, user, stateRef.current);
        }
        setStatus('synced');
      } catch (err) {
        setError(friendlySupabaseError(err));
        setStatus('error');
      } finally {
        syncingRef.current = false;
      }
    },
    [applyRemote, client, pushLocal],
  );

  const configure = useCallback((url: string, key: string) => {
    const next = writeRuntimeConfig(url, key);
    resetSupabaseClientCache();
    setError(null);
    setConfig(next);
    setStatus('signed_out');
  }, []);

  const disconnect = useCallback(() => {
    if (client) void client.auth.signOut().catch(() => undefined);
    if (config?.source !== 'env') clearRuntimeConfig();
    resetSupabaseClientCache();
    setSession(null);
    setMeta(null);
    setConflict(null);
    conflictRef.current = null;
    setLastSyncedAt(null);
    setError(null);
    window.setTimeout(() => {
      const envConfig = getSupabaseConfig();
      setConfig(envConfig);
      setStatus(envConfig ? 'signed_out' : 'local');
    }, 0);
  }, [client, config]);

  const unsynced = Boolean(session && (!meta || meta.userId !== session.user.id || meta.lastSyncedLocal !== state.updatedAt));

  const effectiveStatus: SyncStatus = status === 'signed_out' || status === 'syncing' || status === 'conflict' || status === 'error' || status === 'offline'
    ? status
    : session && unsynced
      ? 'pending'
      : status;

  const value = useMemo<SyncContextValue>(
    () => ({
      configured: Boolean(config),
      configSource: config?.source,
      session,
      userEmail: session?.user.email ?? null,
      status: effectiveStatus,
      error,
      lastSyncedAt,
      unsynced,
      conflict,
      signIn,
      signOut,
      syncNow,
      resolveConflict,
      configure,
      disconnect,
    }),
    [config, session, effectiveStatus, error, lastSyncedAt, unsynced, conflict, signIn, signOut, syncNow, resolveConflict, configure, disconnect],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside SyncProvider');
  return ctx;
}
