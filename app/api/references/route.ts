import { NextResponse } from 'next/server';
import type { PaperRef, WikiRef } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 30;

const UA = 'StudyLab/1.0 (open source study app)';
const headers = { 'user-agent': UA, 'api-user-agent': UA, accept: 'application/json' };

async function json<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(9000), next: { revalidate: 86400 } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch { return null; }
}

interface WikiSearch { pages?: { key: string; title: string; description?: string; excerpt?: string; thumbnail?: { url?: string } }[] }
interface WikiSummary { title: string; description?: string; extract?: string; content_urls?: { desktop?: { page?: string } }; thumbnail?: { source?: string }; type?: string }

async function wiki(query: string): Promise<WikiRef | null> {
  const s = await json<WikiSearch>(`https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(query)}&limit=1`);
  const hit = s?.pages?.[0];
  if (!hit) return null;
  const sum = await json<WikiSummary>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.key)}`);
  if (!sum || sum.type === 'disambiguation') return null;
  return {
    query,
    title: sum.title,
    description: sum.description,
    extract: (sum.extract ?? '').slice(0, 600),
    url: sum.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.key)}`,
    thumbnail: sum.thumbnail?.source,
  };
}

interface OpenAlex { results?: { title?: string; display_name?: string; doi?: string; id: string; publication_year?: number; cited_by_count?: number; authorships?: { author?: { display_name?: string } }[]; primary_location?: { source?: { display_name?: string }; landing_page_url?: string }; open_access?: { oa_url?: string } }[] }
interface Crossref { message?: { items?: { title?: string[]; DOI?: string; URL?: string; author?: { given?: string; family?: string }[]; issued?: { 'date-parts'?: number[][] }; 'container-title'?: string[]; 'is-referenced-by-count'?: number }[] } }

const authorLine = (names: string[]) => (names.length > 2 ? `${names[0]} et al.` : names.join(' & '));

async function papers(query: string, n: number): Promise<PaperRef[]> {
  const oa = await json<OpenAlex>(`https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${n}&sort=relevance_score:desc&filter=type:article|review`);
  if (oa?.results?.length) {
    return oa.results.map((w) => ({
      query,
      title: w.display_name ?? w.title ?? 'Untitled',
      authors: authorLine((w.authorships ?? []).map((a) => a.author?.display_name ?? '').filter(Boolean)),
      year: w.publication_year,
      venue: w.primary_location?.source?.display_name,
      cites: w.cited_by_count,
      url: w.doi ?? w.primary_location?.landing_page_url ?? w.id,
      openAccess: w.open_access?.oa_url ?? undefined,
    }));
  }
  const cr = await json<Crossref>(`https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${n}&select=title,DOI,URL,author,issued,container-title,is-referenced-by-count`);
  return (cr?.message?.items ?? []).map((w) => ({
    query,
    title: w.title?.[0] ?? 'Untitled',
    authors: authorLine((w.author ?? []).map((a) => [a.given, a.family].filter(Boolean).join(' '))),
    year: w.issued?.['date-parts']?.[0]?.[0],
    venue: w['container-title']?.[0],
    cites: w['is-referenced-by-count'],
    url: w.DOI ? `https://doi.org/${w.DOI}` : w.URL ?? '',
  }));
}

export async function POST(req: Request) {
  let body: { topic?: string; concepts?: string[] };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  const topic = String(body.topic ?? '').slice(0, 200).trim();
  const concepts = [...new Set((body.concepts ?? []).map((c) => String(c).slice(0, 80).trim()).filter(Boolean))].slice(0, 8);
  if (!topic && !concepts.length) return NextResponse.json({ error: 'Nothing to look up.' }, { status: 400 });

  const wikiQueries = [topic, ...concepts].filter(Boolean).slice(0, 8);
  const paperQueries = [topic || concepts[0], ...(topic ? concepts.slice(0, 2).map((c) => `${c} ${topic}`) : concepts.slice(1, 3))].filter(Boolean);

  const [wikiHits, paperHits] = await Promise.all([
    Promise.all(wikiQueries.map(wiki)),
    Promise.all(paperQueries.map((q, i) => papers(q, i === 0 ? 6 : 3))),
  ]);
  const seenW = new Set<string>();
  const wikiOut = wikiHits.filter((w): w is WikiRef => !!w && !seenW.has(w.url) && !!seenW.add(w.url));
  const seenP = new Set<string>();
  const papersOut = paperHits.flat().filter((p) => p.url && !seenP.has(p.title.toLowerCase()) && !!seenP.add(p.title.toLowerCase())).slice(0, 12);
  return NextResponse.json({ wiki: wikiOut, papers: papersOut });
}
