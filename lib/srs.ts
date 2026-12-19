// The review schedule. It follows the guide "How to learn any skill faster and forget less":
// - Rule 07: SM-2 intervals. I(1)=1 day, I(2)=6 days, then I(n)=I(n-1)*EF. EF starts at 2.5,
//   falls when an answer was hard and never goes below 1.3. A miss starts again at 1 day.
// - Rule 08: successive relearning. A new card must be right 3 times in its first session,
//   then once in each later session.
// - Rule 06: when an exam date is set, the gap never grows past about a third of the time left.
import type { Card, Grade, Srs } from './types.ts';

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

/** Apply one answer. `inSession` cards that miss come back in the same session. */
export function answer(srs: Srs, q: Grade, opts: { day?: string; examDate?: string } = {}): Outcome {
  const day = opts.day ?? today();
  const correct = q >= 3;
  const s: Srs = { ...srs, last: Date.now() };

  if (s.state === 'new' || s.state === 'learning') {
    s.state = 'learning';
    if (!correct) {
      s.streak = 0;
      s.ef = nextEf(s.ef, q);
      return { srs: s, again: true, correct };
    }
    s.streak += 1;
    if (q === 3) s.ef = nextEf(s.ef, q);
    if (s.streak < FIRST_SESSION_CRITERION) return { srs: s, again: true, correct };
    // Graduated: first review tomorrow.
    s.state = 'review';
    s.reps = 1;
    s.interval = capForExam(1, day, opts.examDate);
    s.due = addDays(day, s.interval);
    s.streak = 0;
    return { srs: s, again: false, correct };
  }

  if (s.state === 'relearning') {
    if (!correct) {
      s.streak = 0;
      return { srs: s, again: true, correct };
    }
    s.streak += 1;
    if (s.streak < LATER_SESSION_CRITERION) return { srs: s, again: true, correct };
    s.state = 'review';
    s.reps = 1;
    s.interval = 1;
    s.due = addDays(day, 1);
    s.streak = 0;
    return { srs: s, again: false, correct };
  }

  // Review state.
  s.ef = nextEf(s.ef, q);
  if (!correct) {
    // A miss resets the gap (rule 07) and the card is relearned now.
    s.lapses += 1;
    s.reps = 0;
    s.interval = 1;
    s.state = 'relearning';
    s.streak = 0;
    s.due = day;
    return { srs: s, again: true, correct };
  }
  s.reps += 1;
  if (s.reps === 1) s.interval = 1;
  else if (s.reps === 2) s.interval = 6;
  else s.interval = Math.round(s.interval * s.ef);
  if (q === 5 && s.reps > 2) s.interval = Math.round(s.interval * 1.15);
  s.interval = capForExam(s.interval, day, opts.examDate);
  s.due = addDays(day, s.interval);
  return { srs: s, again: false, correct };
}

export function isDue(card: Card, day = today()): boolean {
  return card.srs.state !== 'new' && card.srs.due <= day;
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

/** Correct-answer probability a card is likely to have today, for a rough forecast. */
export function forecast(cards: Card[], days = 7, from = today()): number[] {
  const out = Array.from({ length: days }, () => 0);
  for (const c of cards) {
    if (c.srs.state === 'new') continue;
    const d = Math.max(0, daysBetween(from, c.srs.due));
    if (d < days) out[d] += 1;
  }
  return out;
}
