import { useEffect, useState, useSyncExternalStore } from 'react';
import { getDB, getDBVersion, subscribeDB } from '../lib/db';
import type { DB } from '../types';

/** Snapshot réactif de la base locale (équivalent des requêtes Supabase). */
export function useDB(): DB {
  useSyncExternalStore(subscribeDB, getDBVersion);
  return getDB();
}

/** Courte latence simulée pour un feedback perceptible lors des changements de vue. */
export function useSettling(dep: unknown, ms = 260): boolean {
  const [settling, setSettling] = useState(true);
  useEffect(() => {
    setSettling(true);
    const t = window.setTimeout(() => setSettling(false), ms);
    return () => window.clearTimeout(t);
  }, [dep, ms]);
  return settling;
}
