'use client';
// Everything is kept in the browser (IndexedDB). Nothing leaves the device except the text
// sent to the AI route when a key is set, and the search terms sent for references.
import { createStore, get, set, del, keys } from 'idb-keyval';
import { useSyncExternalStore } from 'react';
import type { Card, Notebook, ReviewLog, Settings } from './types';
import { newSrs, today } from './srs';

const db = typeof indexedDB !== 'undefined' ? createStore('study-lab', 'kv') : undefined;

type Listener = () => void;
const listeners = new Set<Listener>();
let version = 0;
function emit() { version++; listeners.forEach((l) => l()); }
export function useStoreVersion(): number {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version, () => 0);
}

export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export async function listNotebooks(): Promise<Notebook[]> {
  if (!db) return [];
  const ks = (await keys(db)).filter((k) => String(k).startsWith('nb:'));
  const all = await Promise.all(ks.map((k) => get<Notebook>(k, db)));
  return all.filter(Boolean).sort((a, b) => b!.updatedAt - a!.updatedAt) as Notebook[];
}

export async function getNotebook(id: string): Promise<Notebook | undefined> {
  return db ? get<Notebook>(`nb:${id}`, db) : undefined;
}

export async function saveNotebook(nb: Notebook): Promise<void> {
  if (!db) return;
  await set(`nb:${nb.id}`, { ...nb, updatedAt: Date.now() }, db);
  emit();
}

export async function deleteNotebook(id: string): Promise<void> {
  if (!db) return;
  await del(`nb:${id}`, db);
  await del(`cards:${id}`, db);
  emit();
}

export function createNotebook(title: string): Notebook {
  return { id: uid(), title: title || 'Untitled notebook', hue: Math.floor(Math.random() * 360), createdAt: Date.now(), updatedAt: Date.now(), sources: [] };
}

export async function getCards(notebookId: string): Promise<Card[]> {
  return (db && (await get<Card[]>(`cards:${notebookId}`, db))) || [];
}

export async function allCards(): Promise<Card[]> {
  const nbs = await listNotebooks();
  return (await Promise.all(nbs.map((n) => getCards(n.id)))).flat();
}

export async function saveCards(notebookId: string, cards: Card[]): Promise<void> {
  if (!db) return;
  await set(`cards:${notebookId}`, cards, db);
  emit();
}

export async function addCards(notebookId: string, items: Pick<Card, 'front' | 'back' | 'type' | 'topic'>[]): Promise<number> {
  const existing = await getCards(notebookId);
  const seen = new Set(existing.map((c) => c.front.trim().toLowerCase()));
  const fresh: Card[] = [];
  for (const it of items) {
    const key = it.front.trim().toLowerCase();
    if (!it.front.trim() || !it.back.trim() || seen.has(key)) continue;
    seen.add(key);
    fresh.push({ ...it, id: uid(), notebookId, createdAt: Date.now(), srs: newSrs() });
  }
  await saveCards(notebookId, [...existing, ...fresh]);
  return fresh.length;
}

export async function updateCard(card: Card): Promise<void> {
  const cards = await getCards(card.notebookId);
  await saveCards(card.notebookId, cards.map((c) => (c.id === card.id ? card : c)));
}

export async function removeCard(card: Card): Promise<void> {
  const cards = await getCards(card.notebookId);
  await saveCards(card.notebookId, cards.filter((c) => c.id !== card.id));
}

export async function getLog(): Promise<ReviewLog[]> {
  return (db && (await get<ReviewLog[]>('log', db))) || [];
}

export async function appendLog(entries: ReviewLog[]): Promise<void> {
  if (!db || !entries.length) return;
  const log = await getLog();
  // Keep the last 20,000 answers.
  await set('log', [...log, ...entries].slice(-20000), db);
  emit();
}

const DEFAULT_SETTINGS: Settings = { newPerDay: 20 };
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((db && (await get<Settings>('settings', db))) || {}) };
}
export async function saveSettings(s: Settings): Promise<void> {
  if (!db) return;
  await set('settings', s, db);
  emit();
}

/** Days in a row with at least one review, ending today or yesterday. */
export function streak(log: ReviewLog[]): number {
  const days = new Set(log.map((l) => today(new Date(l.at))));
  let n = 0;
  const d = new Date();
  if (!days.has(today(d))) d.setDate(d.getDate() - 1);
  while (days.has(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export interface Backup { app: 'study-lab'; version: 1; exportedAt: string; notebooks: Notebook[]; cards: Record<string, Card[]>; log: ReviewLog[] }

export async function exportAll(): Promise<Backup> {
  const notebooks = await listNotebooks();
  const cards: Record<string, Card[]> = {};
  for (const n of notebooks) cards[n.id] = await getCards(n.id);
  return { app: 'study-lab', version: 1, exportedAt: new Date().toISOString(), notebooks, cards, log: await getLog() };
}

export async function importAll(b: Backup): Promise<number> {
  if (!db || b?.app !== 'study-lab' || !Array.isArray(b.notebooks)) throw new Error('This file is not a Study Lab backup.');
  for (const n of b.notebooks) {
    await set(`nb:${n.id}`, n, db);
    await set(`cards:${n.id}`, b.cards?.[n.id] ?? [], db);
  }
  if (Array.isArray(b.log)) await appendLog(b.log);
  emit();
  return b.notebooks.length;
}

export async function wipe(): Promise<void> {
  if (!db) return;
  for (const k of await keys(db)) if (k !== 'settings') await del(k, db);
  emit();
}
