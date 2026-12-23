import { NextResponse } from 'next/server';
import { charLimit, completeJson, keysFrom, ModelError, ownKey } from '@/lib/ai-server';
import { guard, readJson, RULES } from '@/lib/guard';
import { prompts } from '@/lib/prompts';
import { sample } from '@/lib/local';

export const runtime = 'nodejs';
export const maxDuration = 180;

type Body =
  | { kind: 'guide'; title: string; text: string }
  | { kind: 'cards'; title: string; text: string; n?: number; existing?: string[] }
  | { kind: 'quiz'; title: string; text: string; n?: number; only?: 'mcq' | 'short' }
  | { kind: 'ask'; question: string; passages: { id: number; title: string; text: string }[] }
  | { kind: 'grade'; question: string; expected: string; given: string }
  | { kind: 'recall'; title: string; recall: string; keyPoints: string[] };

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);

const MAX_BYTES = 600_000;

export async function POST(req: Request) {
  const blocked = guard(req, ownKey(req) ? RULES.aiOwn : RULES.aiShared, { maxBytes: MAX_BYTES });
  if (blocked) return blocked;
  const keys = keysFrom(req);
  if (!keys.gemini && !keys.groq) return NextResponse.json({ error: 'no-key' }, { status: 400 });
  let body: Body | null;
  try { body = await readJson<Body>(req, MAX_BYTES); } catch { return NextResponse.json({ error: 'That is too much text for one request.' }, { status: 413 }); }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const limit = charLimit(keys);
  try {
    let p: { system: string; user: string };
    switch (body.kind) {
      case 'guide': p = prompts.guide(sample(clip(body.text, MAX_BYTES), limit), clip(body.title, 200)); break;
      case 'cards': p = prompts.cards(sample(clip(body.text, MAX_BYTES), limit), clip(body.title, 200), Math.min(40, Math.max(5, Number(body.n) || 20)), (Array.isArray(body.existing) ? body.existing : []).slice(0, 400).map((e) => clip(e, 120))); break;
      case 'quiz': p = prompts.quiz(sample(clip(body.text, MAX_BYTES), limit), clip(body.title, 200), Math.min(25, Math.max(5, Number(body.n) || 10)), body.only === 'mcq' || body.only === 'short' ? body.only : undefined); break;
      case 'ask': p = prompts.ask(clip(body.question, 1000), (Array.isArray(body.passages) ? body.passages : []).slice(0, 8).map((x) => ({ id: Number(x.id), title: clip(x.title, 120), text: clip(x.text, 2000) }))); break;
      case 'grade': p = prompts.grade(clip(body.question, 600), clip(body.expected, 800), clip(body.given, 800)); break;
      case 'recall': p = prompts.recall(clip(body.recall, 8000), (Array.isArray(body.keyPoints) ? body.keyPoints : []).slice(0, 20).map((k) => clip(k, 400)), clip(body.title, 200)); break;
      default: return NextResponse.json({ error: 'Unknown kind' }, { status: 400 });
    }
    // Grading happens mid-review, so it gets one quick try instead of the full fallback chain.
    const data = await completeJson<Record<string, unknown>>(keys, p.system, p.user, body.kind === 'grade' ? 20_000 : undefined);
    return NextResponse.json(data);
  } catch (e) {
    const status = e instanceof ModelError ? e.status : 500;
    console.error('generate failed', String(body.kind).slice(0, 20), status, e instanceof Error ? e.message : e);
    // Only our own messages go back to the browser, never raw errors from elsewhere.
    return NextResponse.json({ error: e instanceof ModelError ? e.message : 'Something went wrong. Try again.' }, { status });
  }
}
