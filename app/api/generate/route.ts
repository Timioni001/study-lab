import { NextResponse } from 'next/server';
import { charLimit, completeJson, keysFrom, ModelError } from '@/lib/ai-server';
import { prompts } from '@/lib/prompts';
import { sample } from '@/lib/local';

export const runtime = 'nodejs';
export const maxDuration = 300;

type Body =
  | { kind: 'guide'; title: string; text: string }
  | { kind: 'cards'; title: string; text: string; n?: number; existing?: string[] }
  | { kind: 'quiz'; title: string; text: string; n?: number }
  | { kind: 'ask'; question: string; passages: { id: number; title: string; text: string }[] }
  | { kind: 'grade'; question: string; expected: string; given: string }
  | { kind: 'recall'; title: string; recall: string; keyPoints: string[] };

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);

export async function POST(req: Request) {
  const keys = keysFrom(req);
  if (!keys.gemini && !keys.groq) return NextResponse.json({ error: 'no-key' }, { status: 400 });
  let body: Body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  const limit = charLimit(keys);
  try {
    let p: { system: string; user: string };
    switch (body.kind) {
      case 'guide': p = prompts.guide(sample(clip(body.text, 2_000_000), limit), clip(body.title, 200)); break;
      case 'cards': p = prompts.cards(sample(clip(body.text, 2_000_000), limit), clip(body.title, 200), Math.min(40, Math.max(5, body.n ?? 20)), (body.existing ?? []).map((e) => clip(e, 120))); break;
      case 'quiz': p = prompts.quiz(sample(clip(body.text, 2_000_000), limit), clip(body.title, 200), Math.min(25, Math.max(5, body.n ?? 10))); break;
      case 'ask': p = prompts.ask(clip(body.question, 1000), (body.passages ?? []).slice(0, 8).map((x) => ({ id: Number(x.id), title: clip(x.title, 120), text: clip(x.text, 2000) }))); break;
      case 'grade': p = prompts.grade(clip(body.question, 600), clip(body.expected, 800), clip(body.given, 800)); break;
      case 'recall': p = prompts.recall(clip(body.recall, 8000), (body.keyPoints ?? []).slice(0, 20).map((k) => clip(k, 400)), clip(body.title, 200)); break;
      default: return NextResponse.json({ error: 'Unknown kind' }, { status: 400 });
    }
    const data = await completeJson<Record<string, unknown>>(keys, p.system, p.user);
    return NextResponse.json(data);
  } catch (e) {
    const status = e instanceof ModelError ? e.status : 500;
    console.error('generate failed', body.kind, status, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Something went wrong.' }, { status });
  }
}
