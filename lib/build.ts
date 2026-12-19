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
  // A rebuild that falls back should never replace a better AI version already saved.
  const before = await getNotebook(id);
  const keepGuide = g.engine === 'local' && before?.guide?.engine === 'ai';
  if (g.note) notes.push(keepGuide ? g.note.replace('Used the built-in generator instead.', 'Kept your earlier AI version.') : g.note);
  nb = { ...before!, guide: keepGuide ? before!.guide : g.data };
  await saveNotebook(nb);

  onStep('cards');
  const existing = await getCards(id);
  const c = await generateCards(nb, existing, 24);
  if (c.note && !notes.includes(c.note)) notes.push(c.note);
  if (c.engine === 'ai' || existing.length === 0) await addCards(id, c.data);

  onStep('quiz');
  const q = await generateQuiz(nb, 10);
  if (q.note && !notes.includes(q.note)) notes.push(q.note);
  const last = (await getNotebook(id))!;
  const keepQuiz = q.engine === 'local' && last.quiz?.engine === 'ai';
  const fresh: Notebook = { ...last, quiz: keepQuiz ? last.quiz : q.data };
  await saveNotebook(fresh);
  onStep('done', notes[0]);
}
