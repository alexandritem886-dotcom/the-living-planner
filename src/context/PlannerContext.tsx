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
import { SCHEMA_VERSION, STORAGE_KEY, type CollectionKey, type PlannerState } from '../types';
import { createDefaultState, hydrateState, loadStateFromStorage } from '../lib/state';
import { nowIso } from '../lib/dates';

type IdCollectionKey = Exclude<CollectionKey, 'dailyPlans' | 'weeklyPlans' | 'monthlyPlans' | 'yearlyPlans'>;

interface PlannerContextValue {
  state: PlannerState;
  storageError: string | null;
  update: (patch: Partial<PlannerState> | ((prev: PlannerState) => Partial<PlannerState>)) => void;
  addItem: <K extends IdCollectionKey>(key: K, item: PlannerState[K][number]) => void;
  updateItem: <K extends IdCollectionKey>(key: K, id: string, patch: Partial<PlannerState[K][number]>) => void;
  removeItem: <K extends IdCollectionKey>(key: K, id: string) => void;
  replaceState: (next: PlannerState, options?: { keepUpdatedAt?: boolean }) => void;
  resetState: () => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

function saveToStorage(state: PlannerState): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return null;
  } catch (error) {
    const quota = error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22);
    return quota
      ? 'Local storage is full. Export a backup and remove large proof attachments to keep saving.'
      : 'Could not save to local storage. Your latest changes may be lost when you close this tab.';
  }
}

export function PlannerProvider({ children, initialState }: { children: ReactNode; initialState?: PlannerState }) {
  const [state, setState] = useState<PlannerState>(() => {
    if (initialState) return hydrateState(initialState);
    if (typeof window === 'undefined') return createDefaultState();
    return loadStateFromStorage(STORAGE_KEY);
  });
  const [storageError, setStorageError] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const error = saveToStorage(state);
      setStorageError(error);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      const error = saveToStorage(stateRef.current);
      if (error) setStorageError(error);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const update = useCallback(
    (patch: Partial<PlannerState> | ((prev: PlannerState) => Partial<PlannerState>)) => {
      setState((prev) => {
        const partial = typeof patch === 'function' ? patch(prev) : patch;
        return { ...prev, ...partial, schemaVersion: SCHEMA_VERSION, updatedAt: nowIso() };
      });
    },
    [],
  );

  const addItem = useCallback(<K extends IdCollectionKey>(key: K, item: PlannerState[K][number]) => {
    setState((prev) => ({
      ...prev,
      [key]: [...(prev[key] as unknown as Array<PlannerState[K][number]>), item],
      updatedAt: nowIso(),
    }));
  }, []);

  const updateItem = useCallback(<K extends IdCollectionKey>(key: K, id: string, patch: Partial<PlannerState[K][number]>) => {
    setState((prev) => ({
      ...prev,
      [key]: (prev[key] as unknown as Array<PlannerState[K][number]>).map((entry) =>
        entry && typeof entry === 'object' && (entry as { id?: string }).id === id
          ? { ...entry, ...patch }
          : entry,
      ),
      updatedAt: nowIso(),
    }));
  }, []);

  const removeItem = useCallback(<K extends IdCollectionKey>(key: K, id: string) => {
    setState((prev) => ({
      ...prev,
      [key]: (prev[key] as unknown as Array<{ id?: string }>).filter((entry) => entry?.id !== id),
      updatedAt: nowIso(),
    }));
  }, []);

  const replaceState = useCallback((next: PlannerState, options?: { keepUpdatedAt?: boolean }) => {
    const hydrated = hydrateState(next);
    if (!options?.keepUpdatedAt) hydrated.updatedAt = nowIso();
    setState(hydrated);
  }, []);

  const resetState = useCallback(() => {
    setState(createDefaultState());
  }, []);

  const value = useMemo<PlannerContextValue>(
    () => ({ state, storageError, update, addItem, updateItem, removeItem, replaceState, resetState }),
    [state, storageError, update, addItem, updateItem, removeItem, replaceState, resetState],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used inside PlannerProvider');
  return ctx;
}
