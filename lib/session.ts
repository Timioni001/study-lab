// Picks the cards for a review session. Pure, so it can be tested without a browser.
import type { Card, ReviewLog } from './types.ts';
import { interleave, isDue, today } from './srs.ts';

/** due and new move the schedule. The others are practice and leave it alone. */
export const MODES = ['due', 'new', 'cram', 'weak', 'flagged'] as const;
export type Mode = (typeof MODES)[number];
export const isPractice = (m: Mode) => m === 'cram' || m === 'weak' || m === 'flagged';

/** Lapses before a card counts as a problem card, one worth rewriting. */
export const LEECH_LAPSES = 4;
export const isLeech = (c: Card) => c.srs.lapses >= LEECH_LAPSES;

/** Higher is harder: misses first, then FSRS difficulty. */
export const hardness = (c: Card) => c.srs.lapses * 10 + (c.srs.d ?? 0);

/** New cards still allowed today, after the ones already started. */
export function newLeft(log: ReviewLog[], perDay: number, day = today()): number {
  const started = new Set<string>();
  // The log is in time order, so walk back from the end and stop at yesterday.
  for (let i = log.length - 1; i >= 0; i--) {
    if (today(new Date(log[i].at)) !== day) break;
    if (log[i].state === 'new' && !log[i].practice) started.add(log[i].cardId);
  }
  return Math.max(0, perDay - started.size);
}

export interface SessionOptions { mode: Mode; topic?: string; limit?: number; newLeft: number; day?: string; seed?: number }

export function buildSession(all: Card[], o: SessionOptions): Card[] {
  const day = o.day ?? today();
  const cards = all.filter((c) => !c.suspended && (!o.topic || c.topic === o.topic));
  const cap = (list: Card[]) => (o.limit ? list.slice(0, o.limit) : list);
  const fresh = cards.filter((c) => c.srs.state === 'new');
  switch (o.mode) {
    case 'new': return interleave(cap(fresh), o.seed);
    case 'cram': return cap(interleave(cards, o.seed));
    case 'flagged': return cap(interleave(cards.filter((c) => c.flagged), o.seed));
    case 'weak': return interleave(cap(cards.filter((c) => c.srs.state !== 'new' && hardness(c) > 0).sort((a, b) => hardness(b) - hardness(a))), o.seed);
    default: {
      // Due first (the steepest loss comes first), then new, each mixed across notebooks and topics.
      const due = cards.filter((c) => isDue(c, day) || c.srs.state === 'learning' || c.srs.state === 'relearning');
      return cap([...interleave(due, o.seed), ...interleave(fresh.slice(0, o.newLeft), o.seed)]);
    }
  }
}
