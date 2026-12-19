import { NextResponse } from 'next/server';
import { serverKeys } from '@/lib/ai-server';

export const dynamic = 'force-dynamic';

/** Tells the app whether the deployment has its own AI key. Never returns the key. */
export function GET() {
  const k = serverKeys();
  return NextResponse.json({ ai: Boolean(k.gemini || k.groq), provider: k.gemini ? 'gemini' : k.groq ? 'groq' : null });
}
