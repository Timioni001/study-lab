'use client';
import { useEffect, useState } from 'react';
import { allCards, getCards, getFocus, getLog, getNotebook, getNotes, getSettings, getTests, listNotebooks, useStoreVersion } from '@/lib/store';
import { isDue, today } from '@/lib/srs';
import type { Card, FocusSession, Note, Notebook, ReviewLog, Settings, TestAttempt } from '@/lib/types';

/** Loads data from the store and reloads it whenever the store changes. */
export function useStore<T>(load: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const v = useStoreVersion();
  const [data, setData] = useState<T>();
  useEffect(() => {
    let live = true;
    load().then((d) => live && setData(d));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, ...deps]);
  return data;
}

export const useNotebooks = () => useStore<Notebook[]>(listNotebooks);
export const useNotebook = (id: string) => useStore<Notebook | null>(async () => (await getNotebook(id)) ?? null, [id]);
export const useCards = (id: string) => useStore<Card[]>(() => getCards(id), [id]);
export const useAllCards = () => useStore<Card[]>(() => allCards());
export const useNotes = (id: string) => useStore<Note[]>(() => getNotes(id), [id]);
export const useTests = () => useStore<TestAttempt[]>(getTests);
export const useFocusLog = () => useStore<FocusSession[]>(getFocus);
export const useLog = () => useStore<ReviewLog[]>(getLog);
export const useSettings = () => useStore<Settings>(getSettings);

export function useDueCount(): number {
  const cards = useAllCards();
  const d = today();
  return (cards ?? []).filter((c) => isDue(c, d)).length;
}
