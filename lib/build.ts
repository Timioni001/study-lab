'use client';
import { generateCards, generateGuide, generateQuiz } from './ai';
import { addCards, getCards, getNotebook, saveNotebook } from './store';
import type { Notebook } from './types';

export type Step = 'guide' | 'cards' | 'quiz';

/** Builds the full study set for a notebook: guide first, then cards, then a practice test. */
export async function buildStudySet(id: string, onStep: (s: Step | 'done', note?: string) => void): Promise<void> {
  const notes: string[] = [];
  let nb = await getNotebook(id);
  if (!nb) return;
  onStep('guide');
  const g = await generateGuide(nb);
  if (g.note) notes.push(g.note);
  nb = { ...(await getNotebook(id))!, guide: g.data };
  await saveNotebook(nb);

  onStep('cards');
  const c = await generateCards(nb, await getCards(id), 24);
  if (c.note && !notes.includes(c.note)) notes.push(c.note);
  await addCards(id, c.data);

  onStep('quiz');
  const q = await generateQuiz(nb, 10);
  if (q.note && !notes.includes(q.note)) notes.push(q.note);
  const fresh: Notebook = { ...(await getNotebook(id))!, quiz: q.data };
  await saveNotebook(fresh);
  onStep('done', notes[0]);
}
