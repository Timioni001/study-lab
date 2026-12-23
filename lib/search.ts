// Search across the whole library: notebooks, cards, notes and source text.
import type { Card, Note, Notebook } from './types.ts';

export interface Hit { kind: 'notebook' | 'card' | 'note' | 'source'; id: string; title: string; detail: string; href: string }

/** The words around a match, on one line. */
export function snippet(text: string, q: string, around = 50): string {
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return text.slice(0, around * 2).replace(/\s+/g, ' ').trim();
  const from = Math.max(0, at - around), to = Math.min(text.length, at + q.length + around);
  return `${from ? '...' : ''}${text.slice(from, to).replace(/\s+/g, ' ').trim()}${to < text.length ? '...' : ''}`;
}

export function searchAll(query: string, lib: { notebooks: Notebook[]; cards: Card[]; notes: (Note & { notebookId: string })[] }, each = 5): Hit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const has = (s?: string) => !!s && s.toLowerCase().includes(q);
  const name = new Map(lib.notebooks.map((n) => [n.id, n.title]));
  const e = encodeURIComponent;
  const books = lib.notebooks.filter((n) => has(n.title) || has(n.subject)).slice(0, each)
    .map((n): Hit => ({ kind: 'notebook', id: n.id, title: n.title, detail: n.subject ?? 'Notebook', href: `/n/${n.id}` }));
  if (q.length < 2) return books;
  const cards = lib.cards.filter((c) => has(c.front) || has(c.back)).slice(0, each)
    .map((c): Hit => ({ kind: 'card', id: c.id, title: c.front, detail: name.get(c.notebookId) ?? '', href: `/n/${c.notebookId}?tab=cards&q=${e(query.trim())}` }));
  const notes = lib.notes.filter((n) => has(n.title) || has(n.body)).slice(0, each)
    .map((n): Hit => ({ kind: 'note', id: n.id, title: n.title || 'Untitled note', detail: snippet(n.body, q), href: `/n/${n.notebookId}?tab=notes&note=${e(n.id)}` }));
  const sources: Hit[] = [];
  for (const n of lib.notebooks) for (const s of n.sources) {
    if (sources.length < each && (has(s.title) || has(s.text))) sources.push({ kind: 'source', id: s.id, title: s.title, detail: snippet(s.text, q), href: `/n/${n.id}?tab=sources&source=${e(s.id)}` });
  }
  return [...books, ...cards, ...notes, ...sources];
}
