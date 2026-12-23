import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Card, Notebook, ReviewLog, Srs } from './types.ts';
import { addDays, isDue, newSrs, recallOn, today } from './srs.ts';
import { buildSession, newLeft } from './session.ts';
import { heatmap, longestStreak, retention, retentionByWeek, stages } from './stats.ts';
import { examPlan, examsToIcs, monthGrid } from './plan.ts';
import { quizFromCards } from './quiz.ts';
import { searchAll, snippet } from './search.ts';

const DAY = '2026-12-19';
const at = (day: string, h = 12) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const card = (id: string, srs: Partial<Srs> = {}, more: Partial<Card> = {}): Card => ({ id, notebookId: 'n', front: `front ${id}`, back: `back ${id}`, type: 'qa', createdAt: 0, srs: { ...newSrs(DAY), ...srs }, ...more });
const known = (id: string, more: Partial<Srs> = {}, extra: Partial<Card> = {}) => card(id, { state: 'review', interval: 10, s: 10, d: 5, due: DAY, last: at(addDays(DAY, -10)), ...more }, extra);
const log = (day: string, more: Partial<ReviewLog> = {}): ReviewLog => ({ at: at(day), cardId: 'c', notebookId: 'n', correct: true, grade: 4, firstTry: true, state: 'review', ...more });
const ids = (c: Card[]) => c.map((x) => x.id).sort();

test('paused cards are never due and never in a session', () => {
  const c = known('a', {}, { suspended: true });
  assert.equal(isDue(c, DAY), false);
  for (const mode of ['due', 'cram', 'weak'] as const) assert.deepEqual(buildSession([c], { mode, newLeft: 9, day: DAY }), []);
});

test('a normal session takes due cards first and caps new ones', () => {
  const s = buildSession([card('n1'), card('n2'), card('n3'), known('d'), known('later', { due: addDays(DAY, 3) })], { mode: 'due', newLeft: 2, day: DAY });
  assert.equal(s[0].id, 'd');
  assert.equal(s.length, 3);
});

test('practice modes pick the right cards', () => {
  const cards = [card('new'), known('hard', { lapses: 5 }), known('easy', { d: 1 }), known('flag', { d: 2 }, { flagged: true, topic: 'T' })];
  assert.deepEqual(ids(buildSession(cards, { mode: 'flagged', newLeft: 0 })), ['flag']);
  assert.deepEqual(ids(buildSession(cards, { mode: 'weak', limit: 1, newLeft: 0 })), ['hard']);
  assert.equal(buildSession(cards, { mode: 'cram', newLeft: 0 }).length, 4);
  assert.deepEqual(ids(buildSession(cards, { mode: 'cram', topic: 'T', newLeft: 0 })), ['flag']);
});

test('the new card limit counts each card started today once', () => {
  const l = [log(addDays(DAY, -1), { state: 'new', cardId: 'old' }), log(DAY, { state: 'new', cardId: 'a' }), log(DAY, { state: 'learning', cardId: 'a' }), log(DAY, { state: 'new', cardId: 'b', practice: true })];
  assert.equal(newLeft(l, 20, DAY), 19);
  assert.equal(newLeft(l, 1, DAY), 0);
});

test('retention ignores practice, repeats and new cards', () => {
  const l = [log(DAY), log(DAY, { correct: false }), log(DAY, { practice: true, firstTry: false }), log(DAY, { state: 'new', correct: false }), log(DAY, { firstTry: false })];
  assert.deepEqual(retention(l), { right: 1, n: 2 });
});

test('weekly retention puts answers in the right week', () => {
  const w = retentionByWeek([log(DAY), log(addDays(DAY, -6)), log(addDays(DAY, -7)), log(addDays(DAY, -500))], 3, DAY);
  assert.deepEqual(w.map((x) => x.n), [0, 1, 2]);
  assert.equal(w[2].to, DAY);
});

test('heatmap ends today and starts weeks on Monday', () => {
  const h = heatmap([log(DAY), log(DAY)], 4, DAY); // DAY is a Saturday
  assert.equal(h.length, 4);
  assert.equal(h[3].length, 6);
  assert.deepEqual(h[3].at(-1), { day: DAY, n: 2, level: 4 });
  assert.equal(h[0].length, 7);
});

test('longest streak survives gaps', () => {
  assert.equal(longestStreak([log(DAY), log(addDays(DAY, -1)), log(addDays(DAY, -2)), log(addDays(DAY, -9))]), 3);
  assert.equal(longestStreak([]), 0);
});

test('stages add up to every card', () => {
  const s = stages([card('a'), known('b'), known('c', { interval: 30 }), card('d', { state: 'learning' }), card('e', {}, { suspended: true })]);
  assert.deepEqual(s, { fresh: 1, learning: 1, young: 1, mature: 1, suspended: 1 });
});

test('recall falls as the day gets further away', () => {
  assert.ok(Math.abs(recallOn(known('a'), DAY) - 0.9) < 0.001);
  assert.ok(recallOn(known('a'), addDays(DAY, 30)) < 0.9);
  assert.equal(recallOn(card('n'), DAY), 0);
});

test('exam plan spreads new cards and leaves time for repeats', () => {
  const p = examPlan([...Array.from({ length: 16 }, (_, i) => card(`n${i}`)), known('k')], addDays(DAY, 10), DAY);
  assert.equal(p.daysLeft, 10);
  assert.equal(p.newPerDay, 2);
  assert.equal(p.startBy, addDays(DAY, 7));
  assert.ok(p.ready > 0 && p.ready < 0.1);
  assert.equal(examPlan([card('a')], DAY, DAY).newPerDay, 1);
  assert.equal(examPlan([card('a')], addDays(DAY, -1), DAY).newPerDay, 0);
  assert.equal(examPlan([], DAY, DAY).ready, 0);
});

test('month grid is whole weeks and holds every day', () => {
  const g = monthGrid(2026, 1);
  assert.equal(g.length % 7, 0);
  assert.equal(g.filter((d) => d.inMonth).length, 28);
  assert.equal(monthGrid(2026, 12).find((d) => d.inMonth)!.day, '2027-01-01');
});

test('calendar file escapes text and folds long lines', () => {
  const ics = examsToIcs([{ id: 'x', title: `Law, part 1; ${'é'.repeat(80)}`, examDate: '2026-12-31' }, { id: 'y', title: 'No date' }]);
  assert.ok(ics.includes('Law\\, part 1\\; '));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20270101'));
  assert.ok(!ics.includes('No date'));
  for (const l of ics.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75);
});

test('a test from cards has one right option and three different wrong ones', () => {
  const cards = Array.from({ length: 8 }, (_, i) => card(String(i)));
  const q = quizFromCards(cards, 6, 'mcq');
  assert.equal(q.items.length, 6);
  for (const it of q.items) {
    assert.equal(it.kind, 'mcq');
    assert.equal(new Set(it.options).size, 4);
    assert.ok(it.options!.includes(it.answer));
  }
  assert.ok(quizFromCards(cards, 6, 'short').items.every((i) => i.kind === 'short'));
  assert.ok(quizFromCards(cards.slice(0, 2), 6, 'mcq').items.every((i) => i.kind === 'short'), 'too few cards for options');
});

test('search finds text in every kind of thing', () => {
  const nb = { id: 'n', title: 'Cells', sources: [{ id: 's', title: 'Ch 1', text: 'The mitochondria make energy.' }] } as unknown as Notebook;
  const hits = searchAll('mitoch', { notebooks: [nb], cards: [card('1', {}, { back: 'Mitochondria' })], notes: [{ id: 'o', notebookId: 'n', title: 'A', body: 'mitochondria!', createdAt: 0, updatedAt: 0 }] });
  assert.deepEqual(hits.map((h) => h.kind), ['card', 'note', 'source']);
  assert.equal(searchAll('  ', { notebooks: [nb], cards: [], notes: [] }).length, 0);
  assert.ok(snippet(`${'x '.repeat(100)}needle${' y'.repeat(100)}`, 'NEEDLE').includes('needle'));
  assert.ok(today().length === 10);
});
