// Builds a practice test from the cards in a notebook. Works offline and needs no AI.
import type { Card, Quiz, QuizItem, QuizKind } from './types.ts';

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Wrong options are answers from other cards: the same type first, then the same topic, then the closest in length. */
function wrongOptions(card: Card, pool: Card[]): string[] {
  const seen = new Set([norm(card.back)]);
  const score = (c: Card) => (c.type === card.type ? 0 : 1000) + (c.topic && c.topic === card.topic ? 0 : 200) + Math.abs(c.back.length - card.back.length);
  const out: string[] = [];
  for (const c of shuffle(pool).sort((a, b) => score(a) - score(b))) {
    if (out.length === 3) break;
    // The same question with another answer could be right too, so it is never offered as wrong.
    if (seen.has(norm(c.back)) || norm(c.front) === norm(card.front)) continue;
    seen.add(norm(c.back));
    out.push(c.back);
  }
  return out;
}

export function quizFromCards(cards: Card[], n = 10, only?: QuizKind): Quiz {
  const live = cards.filter((c) => !c.suspended);
  const items: QuizItem[] = shuffle(live).slice(0, n).map((c, i) => {
    const wrong = only === 'short' || (!only && i % 3 === 2) ? [] : wrongOptions(c, live);
    const base = { id: crypto.randomUUID(), q: c.front, answer: c.back, why: '', topic: c.topic };
    return wrong.length === 3 ? { ...base, kind: 'mcq', options: shuffle([...wrong, c.back]) } : { ...base, kind: 'short' };
  });
  return { items, createdAt: Date.now(), engine: 'local', from: 'cards' };
}
