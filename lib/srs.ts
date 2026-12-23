// The review schedule. It follows the guide "How to learn any skill faster and forget less":
// - Rule 07: widen the gap after each correct answer and reset it after a miss. The gaps come
//   from FSRS (lib/fsrs.ts), which predicts when each card drops to your chosen retention.
//   The first review after learning is always the next day, because the steepest loss comes first.
// - Rule 08: successive relearning. A new card must be right 3 times in its first session,
//   then once in each later session.
// - Rule 06: when an exam date is set, the gap never grows past about a third of the time left.
import type { Card, Grade, Srs } from './types.ts';
import { DEFAULT_RETENTION, forgetStability, initDifficulty, initStability, intervalFor, nextDifficulty, recallStability, retrievability, shortTermStability, type Rating } from './fsrs.ts';

export const FIRST_SESSION_CRITERION = 3;
export const LATER_SESSION_CRITERION = 1;
export const MIN_EF = 1.3;
export const START_EF = 2.5;
export const TARGET_ACCURACY = 0.85;

export function today(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d + n);
  return today(date);
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function newSrs(day = today()): Srs {
  return { state: 'new', ef: START_EF, interval: 0, reps: 0, lapses: 0, due: day, streak: 0 };
}

export function nextEf(ef: number, q: Grade): number {
  const next = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return Math.max(MIN_EF, Math.round(next * 100) / 100);
}

/** Cap the gap so the last review lands before the exam (rule 06: gap of about a third of the time left). */
export function capForExam(interval: number, day: string, examDate?: string): number {
  if (!examDate) return interval;
  const left = daysBetween(day, examDate);
  if (left <= 1) return 1;
  return Math.max(1, Math.min(interval, Math.round(left / 3)));
}

export interface Outcome {
  srs: Srs;
  /** True when the card must come back again in this session. */
  again: boolean;
  /** True when this answer counted toward accuracy (a real recall, right or wrong). */
  correct: boolean;
}

const RATING: Record<Grade, Rating> = { 0: 1, 3: 2, 4: 3, 5: 4 };

/** Cards made before FSRS have only SM-2 numbers. Estimate a memory state from them. */
function memory(s: Srs): { st: number; df: number } | null {
  if (s.s && s.d) return { st: s.s, df: s.d };
  if (s.state === 'review' || s.state === 'relearning') {
    return { st: Math.max(1, s.interval || 1), df: Math.min(10, Math.max(1, 11 - 4 * ((s.ef ?? START_EF) - MIN_EF))) };
  }
  return null;
}

/** Day of the last answer, for how long the card has been resting. */
function lastDay(s: Srs): string {
  return s.last ? today(new Date(s.last)) : addDays(s.due, -(s.interval || 0));
}

/** Chance of recalling a card on a given day if it is not reviewed before then. New cards count as unknown. */
export function recallOn(card: Card, day: string): number {
  const m = memory(card.srs);
  if (card.srs.state === 'new' || !m) return 0;
  return retrievability(daysBetween(lastDay(card.srs), day), m.st);
}

/** Apply one answer. Cards that miss, or are still being learned, come back in the same session. */
export function answer(srs: Srs, q: Grade, opts: { day?: string; examDate?: string; retention?: number } = {}): Outcome {
  const day = opts.day ?? today();
  const retention = opts.retention ?? DEFAULT_RETENTION;
  const g = RATING[q];
  const correct = q >= 3;
  const s: Srs = { ...srs, last: Date.now() };
  const mem = memory(srs);

  if (s.state === 'new' || s.state === 'learning' || s.state === 'relearning') {
    const relearn = s.state === 'relearning';
    if (!mem) { s.s = initStability(g); s.d = initDifficulty(g); }
    else { s.s = shortTermStability(mem.st, g); s.d = nextDifficulty(mem.df, g); }
    if (!relearn) s.state = 'learning';
    if (!correct) {
      s.streak = 0;
      return { srs: s, again: true, correct };
    }
    s.streak += 1;
    if (s.streak < (relearn ? LATER_SESSION_CRITERION : FIRST_SESSION_CRITERION)) return { srs: s, again: true, correct };
    // Learned. It comes back tomorrow (rule 01; after a miss the gap starts again, rule 07).
    // From then on FSRS picks the gaps from the stability it has tracked.
    s.state = 'review';
    s.reps = relearn ? s.reps : 1;
    s.interval = capForExam(1, day, opts.examDate);
    s.due = addDays(day, s.interval);
    s.streak = 0;
    return { srs: s, again: false, correct };
  }

  // Review state.
  const m = mem ?? { st: Math.max(1, s.interval || 1), df: 5 };
  const r = retrievability(daysBetween(lastDay(srs), day), m.st);
  s.d = nextDifficulty(m.df, g);
  if (!correct) {
    // A miss resets the gap (rule 07) and the card is relearned now.
    s.s = forgetStability(m.df, m.st, r);
    s.lapses += 1;
    s.interval = 1;
    s.state = 'relearning';
    s.streak = 0;
    s.due = day;
    return { srs: s, again: true, correct };
  }
  s.s = recallStability(m.df, m.st, r, g);
  s.reps += 1;
  let next = intervalFor(s.s, retention);
  // Easy is never shorter than Good, and Hard never longer, for the same card on the same day.
  if (g === 4) next = Math.max(next, intervalFor(recallStability(m.df, m.st, r, 3), retention) + 1);
  if (g === 2) next = Math.min(next, intervalFor(recallStability(m.df, m.st, r, 3), retention));
  s.interval = capForExam(next, day, opts.examDate);
  s.due = addDays(day, s.interval);
  return { srs: s, again: false, correct };
}

export function isDue(card: Card, day = today()): boolean {
  return !card.suspended && card.srs.state !== 'new' && card.srs.due <= day;
}

/** Interleave: take cards round robin across notebooks and topics so similar items are mixed (rule 09). */
export function interleave<T extends { notebookId: string; topic?: string }>(items: T[], seed = Date.now()): T[] {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const k = `${it.notebookId}::${it.topic ?? ''}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(it);
  }
  let r = seed % 2147483647 || 1;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const lists = [...groups.values()].map((g) => g.sort(() => rand() - 0.5));
  const out: T[] = [];
  while (lists.some((l) => l.length)) {
    for (const l of lists.sort(() => rand() - 0.5)) if (l.length) out.push(l.shift()!);
  }
  return out;
}

export function accuracyAdvice(acc: number, n: number): { tone: 'low' | 'ok' | 'high'; text: string } {
  if (n < 5) return { tone: 'ok', text: 'Answer a few more to see where you stand.' };
  if (acc > 0.95) return { tone: 'high', text: 'Near perfect means the work is too easy. Add harder cards or wait longer between reviews.' };
  if (acc < 0.7) return { tone: 'low', text: 'Below 70% the work is too hard. Read the source again, then test yourself.' };
  return { tone: 'ok', text: 'Close to the 85% target. Hard but winnable is the goal.' };
}

/** Cards that come due on each of the next days. Overdue cards count as today. */
export function forecast(cards: Card[], days = 7, from = today()): number[] {
  const out = Array.from({ length: days }, () => 0);
  for (const c of cards) {
    if (c.srs.state === 'new' || c.suspended) continue;
    const d = Math.max(0, daysBetween(from, c.srs.due));
    if (d < days) out[d] += 1;
  }
  return out;
}
