'use client';
// Everything is kept in the browser (IndexedDB). Nothing leaves the device except the text
// sent to the AI route when a key is set, and the search terms sent for references.
import { createStore, get, set, del, keys, update } from 'idb-keyval';
import { useSyncExternalStore } from 'react';
import type { Card, FocusSession, Note, Notebook, ReviewLog, Settings, TestAttempt } from './types';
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

/** Changes some fields on the saved notebook, so a stale copy on screen never overwrites newer work. */
export async function updateNotebook(id: string, patch: Partial<Notebook>): Promise<void> {
  const nb = await getNotebook(id);
  if (nb) await saveNotebook({ ...nb, ...patch });
}

export async function deleteNotebook(id: string): Promise<void> {
  if (!db) return;
  await del(`nb:${id}`, db);
  await del(`cards:${id}`, db);
  await del(`notes:${id}`, db);
  await set('tests', (await getTests()).filter((t) => t.notebookId !== id), db);
  emit();
}

export function createNotebook(title: string): Notebook {
  return { id: uid(), title: title || 'Untitled notebook', hue: Math.floor(Math.random() * 360), createdAt: Date.now(), updatedAt: Date.now(), sources: [] };
}

export async function getCards(notebookId: string): Promise<Card[]> {
  return (db && (await get<Card[]>(`cards:${notebookId}`, db))) || [];
}

/** Every card in play. Archived notebooks are left out unless asked for. */
export async function allCards(withArchived = false): Promise<Card[]> {
  const nbs = (await listNotebooks()).filter((n) => withArchived || !n.archived);
  return (await Promise.all(nbs.map((n) => getCards(n.id)))).flat();
}

export async function saveCards(notebookId: string, cards: Card[]): Promise<void> {
  if (!db) return;
  await set(`cards:${notebookId}`, cards, db);
  emit();
}

export async function addCards(notebookId: string, items: (Pick<Card, 'front' | 'back' | 'type' | 'topic'> & { srs?: Card['srs'] })[]): Promise<number> {
  const existing = await getCards(notebookId);
  const seen = new Set(existing.map((c) => c.front.trim().toLowerCase()));
  const fresh: Card[] = [];
  for (const it of items) {
    const key = it.front.trim().toLowerCase();
    if (!it.front.trim() || !it.back.trim() || seen.has(key)) continue;
    seen.add(key);
    fresh.push({ ...it, id: uid(), notebookId, createdAt: Date.now(), srs: it.srs ?? newSrs() });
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

/** Applies one change to several cards at once. Return null to delete a card. */
export async function changeCards(notebookId: string, ids: Set<string>, change: (c: Card) => Card | null): Promise<void> {
  const cards = await getCards(notebookId);
  await saveCards(notebookId, cards.map((c) => (ids.has(c.id) ? change(c) : c)).filter((c): c is Card => c !== null));
}

export async function getNotes(notebookId: string): Promise<Note[]> {
  return (db && (await get<Note[]>(`notes:${notebookId}`, db))) || [];
}

export async function saveNote(notebookId: string, note: Note): Promise<void> {
  if (!db) return;
  await update<Note[]>(`notes:${notebookId}`, (old = []) => (old.some((n) => n.id === note.id) ? old.map((n) => (n.id === note.id ? note : n)) : [note, ...old]), db);
  emit();
}

export async function deleteNote(notebookId: string, id: string): Promise<void> {
  if (!db) return;
  await update<Note[]>(`notes:${notebookId}`, (old = []) => old.filter((n) => n.id !== id), db);
  emit();
}

export async function getTests(): Promise<TestAttempt[]> {
  return (db && (await get<TestAttempt[]>('tests', db))) || [];
}

export async function addTest(t: TestAttempt): Promise<void> {
  if (!db) return;
  await update<TestAttempt[]>('tests', (old = []) => mergeById(old, [t]).slice(-2000), db);
  emit();
}

export async function getFocus(): Promise<FocusSession[]> {
  return (db && (await get<FocusSession[]>('focus', db))) || [];
}

export async function addFocus(f: FocusSession): Promise<void> {
  if (!db) return;
  await update<FocusSession[]>('focus', (old = []) => mergeById(old, [f]).slice(-5000), db);
  emit();
}

function mergeById<T extends { id: string }>(old: T[], add: T[]): T[] {
  const seen = new Set(old.map((x) => x.id));
  return [...old, ...add.filter((x) => !seen.has(x.id))];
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

/** Takes back one answer, for undo in a review. */
export async function removeLog(at: number, cardId: string): Promise<void> {
  if (!db) return;
  await set('log', (await getLog()).filter((l) => !(l.at === at && l.cardId === cardId)), db);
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

export interface Backup {
  app: 'study-lab'; version: 1; exportedAt: string; notebooks: Notebook[]; cards: Record<string, Card[]>; log: ReviewLog[];
  // Added later, so older backups do not have them.
  notes?: Record<string, Note[]>; tests?: TestAttempt[]; focus?: FocusSession[];
}

/** Everything, or a single notebook when an id is given. */
export async function exportAll(only?: string): Promise<Backup> {
  const mine = (x: { notebookId: string }) => !only || x.notebookId === only;
  const notebooks = (await listNotebooks()).filter((n) => !only || n.id === only);
  const cards: Record<string, Card[]> = {};
  const notes: Record<string, Note[]> = {};
  for (const n of notebooks) { cards[n.id] = await getCards(n.id); notes[n.id] = await getNotes(n.id); }
  return {
    app: 'study-lab', version: 1, exportedAt: new Date().toISOString(), notebooks, cards, notes,
    log: (await getLog()).filter(mine), tests: (await getTests()).filter(mine), focus: only ? [] : await getFocus(),
  };
}

const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Keeps only notebooks and cards with the shape the app needs, so a bad file cannot break the library. */
function cleanNotebook(n: unknown): Notebook | null {
  const x = n as Partial<Notebook> | null;
  if (!x || !isStr(x.id) || !/^[\w-]{1,80}$/.test(x.id) || !isStr(x.title) || !Array.isArray(x.sources)) return null;
  const sources = x.sources.filter((s) => s && isStr(s.id) && isStr(s.title) && isStr(s.text));
  return {
    ...x,
    id: x.id,
    title: x.title.slice(0, 300),
    hue: isNum(x.hue) ? x.hue : 0,
    createdAt: isNum(x.createdAt) ? x.createdAt : Date.now(),
    updatedAt: isNum(x.updatedAt) ? x.updatedAt : Date.now(),
    sources,
    subject: isStr(x.subject) ? x.subject.slice(0, 60) : undefined,
    pinned: x.pinned === true || undefined,
    archived: x.archived === true || undefined,
  } as Notebook;
}

function cleanCards(list: unknown, notebookId: string): Card[] {
  if (!Array.isArray(list)) return [];
  const states = new Set(['new', 'learning', 'review', 'relearning']);
  const day = /^\d{4}-\d{2}-\d{2}$/;
  return list.filter((c) => c && isStr(c.id) && isStr(c.front) && isStr(c.back))
    .map((c) => {
      const r = c.srs ?? {};
      // A card with a broken schedule is kept but starts fresh, so it still shows up in review.
      const ok = states.has(r.state) && isStr(r.due) && day.test(r.due) && isNum(r.interval) && r.interval >= 0
        && isNum(r.ef) && r.ef >= 1.3 && r.ef <= 5 && isNum(r.reps) && isNum(r.lapses) && isNum(r.streak);
      if (ok) {
        if (!(isNum(r.s) && r.s > 0)) delete r.s;
        if (!(isNum(r.d) && r.d >= 1 && r.d <= 10)) delete r.d;
      }
      return { ...c, notebookId, topic: isStr(c.topic) ? c.topic : undefined, flagged: c.flagged === true || undefined, suspended: c.suspended === true || undefined, srs: ok ? r : newSrs(today()) };
    }) as Card[];
}

function cleanNotes(list: unknown): Note[] {
  if (!Array.isArray(list)) return [];
  return list.filter((n) => n && isStr(n.id) && isStr(n.title) && isStr(n.body))
    .map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: isNum(n.createdAt) ? n.createdAt : Date.now(), updatedAt: isNum(n.updatedAt) ? n.updatedAt : Date.now() }));
}

export async function importAll(b: Backup): Promise<number> {
  if (!db || b?.app !== 'study-lab' || !Array.isArray(b.notebooks)) throw new Error('This file is not a Study Lab backup.');
  let n = 0;
  for (const raw of b.notebooks) {
    const nb = cleanNotebook(raw);
    if (!nb) continue;
    await set(`nb:${nb.id}`, nb, db);
    await set(`cards:${nb.id}`, cleanCards(b.cards?.[nb.id], nb.id), db);
    // A backup from before notes existed must not wipe the notes already here.
    if (b.notes?.[nb.id]) await set(`notes:${nb.id}`, cleanNotes(b.notes[nb.id]), db);
    n++;
  }
  if (Array.isArray(b.log)) {
    // Importing the same backup twice must not count every answer twice.
    const have = await getLog();
    const seen = new Set(have.map((l) => `${l.at}:${l.cardId}`));
    const add = b.log.filter((l) => l && isNum(l.at) && isStr(l.cardId) && !seen.has(`${l.at}:${l.cardId}`));
    if (add.length) await set('log', [...have, ...add].sort((x, y) => x.at - y.at).slice(-20000), db);
  }
  if (Array.isArray(b.tests)) {
    const add = b.tests.filter((t) => t && isStr(t.id) && isStr(t.notebookId) && isNum(t.at) && isNum(t.right) && isNum(t.total) && t.total > 0 && isNum(t.ms));
    await set('tests', mergeById(await getTests(), add).sort((x, y) => x.at - y.at), db);
  }
  if (Array.isArray(b.focus)) {
    const add = b.focus.filter((f) => f && isStr(f.id) && isNum(f.at) && isNum(f.minutes));
    await set('focus', mergeById(await getFocus(), add).sort((x, y) => x.at - y.at), db);
  }
  emit();
  if (!n) throw new Error('No notebooks in that file could be read.');
  return n;
}

export async function wipe(): Promise<void> {
  if (!db) return;
  for (const k of await keys(db)) if (k !== 'settings') await del(k, db);
  emit();
}
