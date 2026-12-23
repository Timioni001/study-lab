// Numbers for the Progress page, worked out from the review log and the cards.
import type { Card, ReviewLog } from './types.ts';
import { addDays, daysBetween, today } from './srs.ts';
import { hardness } from './session.ts';

/** A card counts as long term once its gap reaches three weeks. */
export const MATURE_DAYS = 21;

const dayOf = (at: number) => today(new Date(at));

export function perDay(log: ReviewLog[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of log) { const d = dayOf(l.at); m.set(d, (m.get(d) ?? 0) + 1); }
  return m;
}

export interface HeatDay { day: string; n: number; level: 0 | 1 | 2 | 3 | 4 }

/** Weeks of days, Monday first, ending with the current week. Days still to come are left out. */
export function heatmap(log: ReviewLog[], weeks = 26, end = today()): HeatDay[][] {
  const counts = perDay(log);
  const [y, m, d] = end.split('-').map(Number);
  const monday = addDays(end, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  const start = addDays(monday, -7 * (weeks - 1));
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)).filter((x) => x <= end));
  const max = Math.max(1, ...cols.flat().map((x) => counts.get(x) ?? 0));
  return cols.map((col) => col.map((day) => {
    const n = counts.get(day) ?? 0;
    return { day, n, level: (n ? Math.min(4, Math.ceil((n / max) * 4)) : 0) as HeatDay['level'] };
  }));
}

/** True retention: first answers on cards that had already been learned. Practice and brand new cards do not count. */
export const countsForRetention = (l: ReviewLog) => l.firstTry && !l.practice && (!l.state || l.state === 'review');

export interface Rate { right: number; n: number }
export function retention(log: ReviewLog[]): Rate {
  const r = { right: 0, n: 0 };
  for (const l of log) if (countsForRetention(l)) { r.n++; if (l.correct) r.right++; }
  return r;
}

/** Retention for each of the last weeks, oldest first. The last one is the 7 days up to today. */
export function retentionByWeek(log: ReviewLog[], weeks = 12, end = today()): (Rate & { from: string; to: string })[] {
  const out = Array.from({ length: weeks }, (_, i) => {
    const to = addDays(end, -7 * (weeks - 1 - i));
    return { from: addDays(to, -6), to, right: 0, n: 0 };
  });
  for (const l of log) {
    if (!countsForRetention(l)) continue;
    const ago = daysBetween(dayOf(l.at), end);
    const w = out[weeks - 1 - Math.floor(ago / 7)];
    if (ago < 0 || !w) continue;
    w.n++; if (l.correct) w.right++;
  }
  return out;
}

export interface Stages { fresh: number; learning: number; young: number; mature: number; suspended: number }
export function stages(cards: Card[]): Stages {
  const s: Stages = { fresh: 0, learning: 0, young: 0, mature: 0, suspended: 0 };
  for (const c of cards) {
    if (c.suspended) s.suspended++;
    else if (c.srs.state === 'new') s.fresh++;
    else if (c.srs.state !== 'review') s.learning++;
    else if (c.srs.interval >= MATURE_DAYS) s.mature++;
    else s.young++;
  }
  return s;
}

export const hardest = (cards: Card[], n = 6) =>
  cards.filter((c) => !c.suspended && c.srs.lapses > 0).sort((a, b) => hardness(b) - hardness(a)).slice(0, n);

export const timeSpent = (log: ReviewLog[]) => log.reduce((a, l) => a + (l.ms ?? 0), 0);

/** Longest run of days in a row with at least one answer. */
export function longestStreak(log: ReviewLog[]): number {
  const days = [...perDay(log).keys()].sort();
  let best = 0, run = 0;
  days.forEach((d, i) => { run = i && daysBetween(days[i - 1], d) === 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

export function duration(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min}m`;
  return min % 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min / 60}h`;
}
