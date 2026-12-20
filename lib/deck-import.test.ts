import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clozeCards, fromText, parseDelimited } from './deck-import.ts';

test('CSV with quotes, commas and a header row', () => {
  const r = fromText('front,back\n"Hello, world","A ""quoted"" answer"\nkidney,nephron\n');
  assert.equal(r.cards.length, 2);
  assert.equal(r.cards[0].back, 'A "quoted" answer');
});

test("Anki text export keeps a first row that only looks like a header", () => {
  const r = fromText('#separator:tab\n#html:true\nterm\tdef<br>two\tTag1\n');
  assert.equal(r.cards.length, 1);
  assert.equal(r.cards[0].back, 'def\ntwo');
  assert.equal(r.cards[0].topic, 'Tag1');
});

test('tab files are detected without a header line', () => {
  assert.deepEqual(parseDelimited('a\tb\nc\td'), [['a', 'b'], ['c', 'd']]);
});

test('one card per cloze number', () => {
  const cs = clozeCards('{{c1::Paracetamol}} overdose is treated with {{c2::N-acetylcysteine::antidote}}', '');
  assert.equal(cs.length, 2);
  assert.equal(cs[1].front, 'Fill the gap: Paracetamol overdose is treated with _____ (antidote)');
  assert.equal(cs[1].back, 'N-acetylcysteine');
});

test('rows with an empty side are skipped', () => {
  assert.equal(fromText('a,\nb,c').skipped, 1);
});
