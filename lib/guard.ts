// Abuse protection for the API routes. Best effort, in memory per server instance,
// so it needs no extra services. Vercel's own DDoS protection sits in front of this.
import 'server-only';
import { NextResponse } from 'next/server';

type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();

function hit(key: string, limit: number, windowMs: number): { ok: boolean; retry: number } {
  const now = Date.now();
  if (buckets.size > 20_000) for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  let b = buckets.get(key);
  if (!b || b.reset < now) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.count++;
  return { ok: b.count <= limit, retry: Math.ceil((b.reset - now) / 1000) };
}

export function clientIp(req: Request): string {
  // Vercel sets these itself, so a caller cannot choose its own IP.
  return req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

/** Only our own pages may call the API. Stops other sites from using the AI key through their visitors. */
export function sameOrigin(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = req.headers.get('origin');
  // Browsers always send one of these on our POST calls. A POST with neither is a script, so refuse it.
  if (!site && !origin && req.method !== 'GET') return false;
  if (origin) {
    try { if (new URL(origin).host !== new URL(req.url).host && new URL(origin).host !== req.headers.get('host')) return false; } catch { return false; }
  }
  return true;
}

export interface Rule { name: string; limit: number; windowMs: number }

/** Returns a response to send back if the request should be refused, or null to go on. */
export function guard(req: Request, rules: Rule[], opts: { maxBytes?: number } = {}): NextResponse | null {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Requests must come from Study Lab.' }, { status: 403 });
  const len = Number(req.headers.get('content-length') ?? 0);
  if (opts.maxBytes && len > opts.maxBytes) return NextResponse.json({ error: 'That is too much text for one request.' }, { status: 413 });
  const ip = clientIp(req);
  for (const r of rules) {
    const key = r.name.startsWith('all:') ? r.name : `${r.name}:${ip}`;
    const res = hit(key, r.limit, r.windowMs);
    if (!res.ok) {
      return NextResponse.json({ error: 'Too many requests. Wait a minute and try again.' }, { status: 429, headers: { 'retry-after': String(res.retry) } });
    }
  }
  return null;
}

/** Reads a JSON body with a hard size cap, even when content-length is missing or wrong. */
export async function readJson<T>(req: Request, maxBytes: number): Promise<T | null> {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new RangeError('too big'); }
    chunks.push(value);
  }
  try { return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks))) as T; } catch { return null; }
}

const MIN = 60_000;
const HOUR = 60 * MIN;
export const RULES = {
  // The shared key: a study set is 3 calls, grading is 1 per card.
  aiShared: [
    { name: 'ai-min', limit: 20, windowMs: MIN },
    { name: 'ai-hour', limit: 200, windowMs: HOUR },
    { name: 'all:ai-min', limit: 150, windowMs: MIN },
  ],
  // The visitor's own key: looser, it is their quota.
  aiOwn: [{ name: 'ai-own-min', limit: 60, windowMs: MIN }],
  refs: [{ name: 'refs-min', limit: 10, windowMs: MIN }, { name: 'refs-hour', limit: 80, windowMs: HOUR }],
  wiki: [{ name: 'wiki-min', limit: 20, windowMs: MIN }],
  status: [{ name: 'status-min', limit: 60, windowMs: MIN }],
} satisfies Record<string, Rule[]>;
