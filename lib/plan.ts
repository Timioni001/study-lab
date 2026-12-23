// Works back from each exam date: how ready the cards are, and how many new ones to start per day.
import type { Card, Notebook } from './types.ts';
import { addDays, daysBetween, recallOn, today } from './srs.ts';

export interface ExamPlan {
  daysLeft: number;
  total: number;
  fresh: number;
  /** Average chance of recall on the exam day if you stopped reviewing now. Cards not started count as 0. */
  ready: number;
  /** New cards to start each day so all of them get repeats before the exam. */
  newPerDay: number;
  /** Last day to start a new card. */
  startBy: string;
}

export function examPlan(cards: Card[], examDate: string, day = today()): ExamPlan {
  const live = cards.filter((c) => !c.suspended);
  const fresh = live.filter((c) => c.srs.state === 'new').length;
  const daysLeft = daysBetween(day, examDate);
  // Keep the last fifth of the time for repeats only.
  const window = Math.max(1, Math.floor(daysLeft * 0.8));
  return {
    daysLeft,
    total: live.length,
    fresh,
    ready: live.length ? live.reduce((a, c) => a + recallOn(c, examDate), 0) / live.length : 0,
    newPerDay: daysLeft < 0 ? 0 : Math.ceil(fresh / window),
    startBy: addDays(day, window - 1),
  };
}

export interface MonthDay { day: string; inMonth: boolean }
/** Whole weeks, Monday first, that cover a month. month is 0 to 11 and may run past the year. */
export function monthGrid(year: number, month: number): MonthDay[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const start = today(first);
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => ({ day: addDays(start, i - lead), inMonth: i >= lead && i < lead + days }));
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Calendar lines may hold 75 bytes. Longer ones continue on the next line after a space. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (size + b > 74) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += b;
  }
  return [...out, cur].join('\r\n');
}

/** Exam dates as an .ics file that Google, Apple and Outlook calendars can open. */
export function examsToIcs(books: Pick<Notebook, 'id' | 'title' | 'examDate'>[], stamp = new Date()): string {
  const compact = (d: string) => d.replace(/-/g, '');
  const now = stamp.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const events = books.filter((b) => b.examDate).flatMap((b) => [
    'BEGIN:VEVENT', `UID:${b.id}@study-lab`, `DTSTAMP:${now}`,
    `DTSTART;VALUE=DATE:${compact(b.examDate!)}`, `DTEND;VALUE=DATE:${compact(addDays(b.examDate!, 1))}`,
    `SUMMARY:${esc(b.title)}`, 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Study Lab//EN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
