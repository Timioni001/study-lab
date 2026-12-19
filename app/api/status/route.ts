import { NextResponse } from 'next/server';
import { serverKeys } from '@/lib/ai-server';
import { guard, RULES } from '@/lib/guard';

export const dynamic = 'force-dynamic';

/** Tells the app whether the deployment has its own AI key. Never returns the key. */
export function GET(req: Request) {
  const blocked = guard(req, RULES.status);
  if (blocked) return blocked;
  const k = serverKeys();
  return NextResponse.json({ ai: Boolean(k.gemini || k.groq), provider: k.gemini ? 'gemini' : k.groq ? 'groq' : null });
}
