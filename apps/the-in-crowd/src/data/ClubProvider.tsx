import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { ClubStore } from './store';
import type { ClubState } from './types';

const Ctx = createContext<ClubStore | null>(null);

export const DEMO_OWNER_ID = 'demo-owner';

export function createBrowserStore(ownerId = DEMO_OWNER_ID): ClubStore {
  const storage = typeof window !== 'undefined' && window.localStorage ? window.localStorage : undefined;
  const tz = import.meta.env.VITE_DEFAULT_TIMEZONE || 'America/Chicago';
  if (!storage) throw new Error('localStorage unavailable');
  return new ClubStore(ownerId, storage, tz, 'demo');
}

export function ClubProvider({ store, children }: { store?: ClubStore | undefined; children: ReactNode }) {
  const value = useMemo(() => store ?? createBrowserStore(), [store]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): ClubStore {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside ClubProvider');
  return s;
}

export function useClub(): ClubState {
  const s = useStore();
  return useSyncExternalStore(s.subscribe, s.getState, s.getState);
}
