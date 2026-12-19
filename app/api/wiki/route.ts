import { NextResponse } from 'next/server';
import { guard, RULES } from '@/lib/guard';

export const runtime = 'nodejs';

const UA = 'StudyLab/1.0 (open source study app)';

interface Extract { query?: { pages?: Record<string, { title?: string; extract?: string; missing?: string }> } }

/** Imports a Wikipedia article as plain text so it can be used as a source. */
export async function GET(req: Request) {
  const blocked = guard(req, RULES.wiki);
  if (blocked) return blocked;
  const title = new URL(req.url).searchParams.get('title')?.slice(0, 200).trim();
  if (!title) return NextResponse.json({ error: 'Add a title.' }, { status: 400 });
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&formatversion=1&titles=${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, 'api-user-agent': UA }, signal: AbortSignal.timeout(10000) });
    const data = (await res.json()) as Extract;
    const page = Object.values(data.query?.pages ?? {})[0];
    if (!page || page.missing !== undefined || !page.extract) return NextResponse.json({ error: `No Wikipedia article called "${title}".` }, { status: 404 });
    const text = page.extract.replace(/\n={2,}\s*(See also|References|Further reading|External links|Notes|Bibliography)\s*={2,}[\s\S]*$/i, '').replace(/^={2,}\s*(.+?)\s*={2,}$/gm, '\n$1\n');
    return NextResponse.json({ title: page.title, text, url: `https://en.wikipedia.org/wiki/${encodeURIComponent((page.title ?? title).replace(/ /g, '_'))}` });
  } catch {
    return NextResponse.json({ error: 'Wikipedia did not answer. Try again.' }, { status: 502 });
  }
}
