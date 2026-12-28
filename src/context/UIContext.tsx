import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type QuickAddTab = 'task' | 'event' | 'note' | 'routine';

export interface QuickAddOptions {
  date?: string;
  prompt?: string;
}

interface QuickAddState {
  tab: QuickAddTab;
  options: QuickAddOptions;
}

interface UIContextValue {
  quickAdd: (QuickAddState & { open: boolean }) | null;
  openQuickAdd: (tab?: QuickAddTab, options?: QuickAddOptions) => void;
  closeQuickAdd: () => void;
  surpriseOpen: boolean;
  openSurprise: () => void;
  closeSurprise: () => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [quickAdd, setQuickAdd] = useState<(QuickAddState & { open: boolean }) | null>(null);
  const [surpriseOpen, setSurpriseOpen] = useState(false);

  const openQuickAdd = useCallback((tab: QuickAddTab = 'task', options: QuickAddOptions = {}) => {
    setQuickAdd({ open: true, tab, options });
  }, []);
  const closeQuickAdd = useCallback(() => setQuickAdd(null), []);
  const openSurprise = useCallback(() => setSurpriseOpen(true), []);
  const closeSurprise = useCallback(() => setSurpriseOpen(false), []);

  const value = useMemo<UIContextValue>(
    () => ({ quickAdd, openQuickAdd, closeQuickAdd, surpriseOpen, openSurprise, closeSurprise }),
    [quickAdd, openQuickAdd, closeQuickAdd, surpriseOpen, openSurprise, closeSurprise],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside UIProvider');
  return ctx;
}
