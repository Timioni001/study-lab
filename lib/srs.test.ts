import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Srs } from './types.ts';
import { answer, newSrs, nextEf, addDays, capForExam, interleave } from './srs.ts';

const DAY = '2026-12-19';

test('new card needs three correct answers in its first session', () => {
  let s = newSrs(DAY);
  let o = answer(s, 4, { day: DAY });
  assert.equal(o.again, true); s = o.srs;
  o = answer(s, 4, { day: DAY });
  assert.equal(o.again, true); s = o.srs;
  o = answer(s, 4, { day: DAY });
  assert.equal(o.again, false);
  assert.equal(o.srs.state, 'review');
  assert.equal(o.srs.due, addDays(DAY, 1));
});

test('a miss in the first session resets the count', () => {
  let s = answer(newSrs(DAY), 4, { day: DAY }).srs;
  s = answer(s, 4, { day: DAY }).srs;
  s = answer(s, 0, { day: DAY }).srs;
  assert.equal(s.streak, 0);
});

test('SM-2 intervals: 1 day, 6 days, then times EF', () => {
  let s: Srs = { ...newSrs(DAY), state: 'review', reps: 1, interval: 1 };
  s = answer(s, 4, { day: DAY }).srs;
  assert.equal(s.interval, 6);
  s = answer(s, 4, { day: DAY }).srs;
  assert.equal(s.interval, 15);
});

test('a miss in review resets to one day', () => {
  const s = { ...newSrs(DAY), state: 'review' as const, reps: 4, interval: 40 };
  const o = answer(s, 0, { day: DAY });
  assert.equal(o.srs.state, 'relearning');
  assert.equal(o.again, true);
  const back = answer(o.srs, 4, { day: DAY });
  assert.equal(back.srs.interval, 1);
  assert.equal(back.srs.due, addDays(DAY, 1));
});

test('EF never goes below 1.3', () => {
  let ef = 2.5;
  for (let i = 0; i < 20; i++) ef = nextEf(ef, 3);
  assert.equal(ef, 1.3);
});

test('exam date caps the gap at about a third of the time left', () => {
  assert.equal(capForExam(60, DAY, addDays(DAY, 30)), 10);
  assert.equal(capForExam(5, DAY, addDays(DAY, 30)), 5);
});

test('interleave keeps every item', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ notebookId: String(i % 3), topic: String(i % 2), i }));
  assert.equal(interleave(items, 7).length, 12);
});
