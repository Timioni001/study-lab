'use client';
import type { Card, Notebook, Quiz, QuizItem, QuizKind, StudyGuide, Engine, References } from './types';
import { getSettings, uid } from './store';
import { chunk, localCards, localGuide, localQuiz, matchScore, recallCoverage, retrieve, sample, type Chunk, type NewCard } from './local';

let statusCache: Promise<{ ai: boolean; provider: string | null }> | null = null;
export function serverStatus() {
  statusCache ??= fetch('/api/status').then((r) => r.json()).catch(() => ({ ai: false, provider: null }));
  return statusCache;
}

export async function aiAvailable(): Promise<boolean> {
  const s = await getSettings();
  if (s.geminiKey || s.groqKey) return true;
  return (await serverStatus()).ai;
}

async function call<T>(body: Record<string, unknown>, opts: { timeoutMs?: number; wait?: boolean } = {}): Promise<T> {
  const s = await getSettings();
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (s.geminiKey) headers['x-gemini-key'] = s.geminiKey;
  if (s.groqKey) headers['x-groq-key'] = s.groqKey;
  const signal = opts.timeoutMs ? AbortSignal.timeout(opts.timeoutMs) : undefined;
  let res = await fetch('/api/generate', { method: 'POST', headers, body: JSON.stringify(body), signal });
  // Free keys allow only a few requests a minute. Wait for the limit to reset and try once more.
  if (res.status === 429 && opts.wait !== false) {
    await new Promise((r) => setTimeout(r, 30_000));
    res = await fetch('/api/generate', { method: 'POST', headers, body: JSON.stringify(body) });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error === 'no-key' ? 'No AI key is set.' : data.error || 'The AI request failed.');
  return data as T;
}

/** The AI reads at most about 90k characters, so send an even sample of long sources, not the whole book. */
const forAi = (text: string) => sample(text, 120_000);

export const corpus = (nb: Notebook) => nb.sources.map((s) => `${s.title}.\n\n${s.text}`).join('\n\n');

export interface Result<T> { data: T; engine: Engine; note?: string }

async function withFallback<T>(ai: () => Promise<T>, local: () => T): Promise<Result<T>> {
  if (!(await aiAvailable())) return { data: local(), engine: 'local' };
  try {
    return { data: await ai(), engine: 'ai' };
  } catch (e) {
    return { data: local(), engine: 'local', note: `${e instanceof Error ? e.message : 'AI failed.'} Used the built-in generator instead.` };
  }
}

const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

export function generateGuide(nb: Notebook): Promise<Result<StudyGuide>> {
  const text = corpus(nb);
  return withFallback(async () => {
    const g = await call<Partial<StudyGuide>>({ kind: 'guide', title: nb.title, text: forAi(text) });
    return {
      overview: str(g.overview),
      keyPoints: arr<string>(g.keyPoints).map(str).filter(Boolean),
      concepts: arr<{ term: string; definition: string }>(g.concepts).filter((c) => c?.term && c?.definition),
      sections: arr<{ heading: string; points: string[] }>(g.sections).filter((s) => s?.heading).map((s) => ({ heading: s.heading, points: arr<string>(s.points) })),
      why: arr<{ q: string; a: string }>(g.why).filter((w) => w?.q && w?.a),
      confusions: arr<{ a: string; b: string; difference: string }>(g.confusions).filter((c) => c?.a && c?.b),
      createdAt: Date.now(),
      engine: 'ai' as const,
    };
  }, () => localGuide(text));
}

export function generateCards(nb: Notebook, existing: Card[], n = 20): Promise<Result<NewCard[]>> {
  const text = corpus(nb);
  return withFallback(async () => {
    const r = await call<{ cards?: NewCard[] }>({ kind: 'cards', title: nb.title, text: forAi(text), n, existing: existing.slice(-300).map((c) => c.front.slice(0, 120)) });
    const types = new Set(['qa', 'cloze', 'why']);
    return arr<NewCard>(r.cards).filter((c) => c?.front && c?.back).map((c) => ({ front: str(c.front), back: str(c.back), type: types.has(c.type) ? c.type : 'qa', topic: str(c.topic) || undefined }));
  }, () => localCards(text, n));
}

export function generateQuiz(nb: Notebook, n = 10, only?: QuizKind): Promise<Result<Quiz>> {
  const text = corpus(nb);
  return withFallback<Quiz>(async () => {
    const r = await call<{ items?: QuizItem[] }>({ kind: 'quiz', title: nb.title, text: forAi(text), n, only });
    const items = arr<QuizItem>(r.items).filter((i) => i?.q && i?.answer).map((i) => {
      const options = i.kind === 'mcq' ? arr<string>(i.options).map(str).filter(Boolean) : undefined;
      const mcq = i.kind === 'mcq' && options && options.length >= 2 && options.includes(str(i.answer));
      return { id: uid(), kind: mcq ? 'mcq' as const : 'short' as const, q: str(i.q), options: mcq ? options : undefined, answer: str(i.answer), why: str(i.why), topic: str(i.topic) || undefined };
    });
    return { items, createdAt: Date.now(), engine: 'ai' as const };
  }, () => localQuiz(text, n, only));
}

export interface Answer { answer: string; followUp?: string; passages: Chunk[] }
export async function askSources(nb: Notebook, question: string): Promise<Result<Answer>> {
  const passages = retrieve(chunk(nb.sources), question, 6);
  return withFallback(async () => {
    const numbered = passages.map((p, i) => ({ id: i + 1, title: p.sourceTitle, text: p.text }));
    const r = await call<{ answer?: string; followUp?: string }>({ kind: 'ask', question, passages: numbered });
    return { answer: str(r.answer), followUp: str(r.followUp), passages };
  }, () => ({
    answer: passages.length ? 'These are the passages in your sources that best match the question. Read them, then close them and answer from memory.' : 'Nothing in your sources matches that question. Try other words, or add a source that covers it.',
    passages,
  }));
}

export interface Verdict { verdict: 'correct' | 'partly' | 'wrong'; feedback?: string }
export async function gradeAnswer(question: string, expected: string, given: string): Promise<Verdict> {
  const s = matchScore(given, expected);
  if (s >= 0.99) return { verdict: 'correct' };
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || !(await aiAvailable())) return { verdict: s >= 0.6 ? 'partly' : 'wrong' };
  try {
    // A review should never stall on the grader. If it is slow or busy, the local check decides.
    const r = await call<Verdict>({ kind: 'grade', question, expected, given }, { timeoutMs: 12_000, wait: false });
    return r.verdict ? r : { verdict: s >= 0.6 ? 'partly' : 'wrong' };
  } catch {
    return { verdict: s >= 0.6 ? 'partly' : 'wrong' };
  }
}

export interface RecallResult { covered: boolean[]; errors: string[]; next: string }
export async function checkRecall(nb: Notebook, recall: string, keyPoints: string[]): Promise<Result<RecallResult>> {
  const local = (): RecallResult => {
    const cov = recallCoverage(recall, keyPoints);
    const missed = cov.filter((c) => !c.hit).length;
    return { covered: cov.map((c) => c.hit), errors: [], next: missed ? `Study the ${missed} points you missed, then try this again tomorrow before you look.` : 'You covered every key point. Try again in a few days to check it holds.' };
  };
  return withFallback(async () => {
    const r = await call<{ covered?: number[]; errors?: string[]; next?: string }>({ kind: 'recall', title: nb.title, recall, keyPoints });
    const set = new Set(arr<number>(r.covered).map(Number));
    return { covered: keyPoints.map((_, i) => set.has(i)), errors: arr<string>(r.errors).map(str).filter(Boolean), next: str(r.next) };
  }, local);
}

export async function fetchReferences(nb: Notebook): Promise<References> {
  const concepts = (nb.guide?.concepts ?? []).map((c) => c.term).slice(0, 8);
  const res = await fetch('/api/references', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ topic: nb.title, concepts }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'References could not be loaded.');
  return { wiki: data.wiki ?? [], papers: data.papers ?? [], createdAt: Date.now() };
}

export async function importWikipedia(title: string): Promise<{ title: string; text: string; url: string }> {
  const res = await fetch(`/api/wiki?title=${encodeURIComponent(title)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Wikipedia did not answer.');
  return data;
}
