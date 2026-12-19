'use client';
import { useState } from 'react';
import { BookOpenText, ExternalLink, Plus, RefreshCw } from 'lucide-react';
import type { Notebook, WikiRef } from '@/lib/types';
import { safeUrl } from '@/lib/utils';
import { fetchReferences, importWikipedia } from '@/lib/ai';
import { getNotebook, saveNotebook, uid } from '@/lib/store';
import { Button, Card, Empty, Eyebrow, Pill, Spinner } from '../ui';
import { toast } from '../Toast';

export function RefsView({ nb }: { nb: Notebook }) {
  const [busy, setBusy] = useState(false);
  const refs = nb.refs;

  async function load() {
    setBusy(true);
    try {
      const r = await fetchReferences(nb);
      const fresh = await getNotebook(nb.id);
      if (fresh) await saveNotebook({ ...fresh, refs: r });
      if (!r.wiki.length && !r.papers.length) toast('Nothing came back. Try renaming the notebook to the topic it covers.', 'warn');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'References could not be loaded.', 'warn');
    }
    setBusy(false);
  }

  async function addAsSource(w: WikiRef) {
    try {
      const a = await importWikipedia(w.title);
      const fresh = await getNotebook(nb.id);
      if (!fresh) return;
      if (fresh.sources.some((s) => s.url === a.url)) return toast('Already a source.', 'info');
      await saveNotebook({ ...fresh, sources: [...fresh.sources, { id: uid(), title: a.title, kind: 'wiki', text: a.text, url: a.url, addedAt: Date.now() }] });
      toast(`Added ${a.title} as a source.`, 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Wikipedia did not answer.', 'warn');
    }
  }

  if (!refs) {
    return (
      <Empty title="Find references" text={`Wikipedia articles for each key concept and research papers on ${nb.title}, from OpenAlex.`}>
        <Button onClick={load} disabled={busy}>{busy ? <Spinner /> : <BookOpenText className="size-4" />} Find references</Button>
      </Empty>
    );
  }

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div><Eyebrow>Wikipedia</Eyebrow><h3 className="mt-1 text-[22px] font-semibold tracking-[-0.035em]">Background reading</h3></div>
          <Button variant="ghost" size="sm" onClick={load} disabled={busy}>{busy ? <Spinner /> : <RefreshCw className="size-3.5" />} Refresh</Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {refs.wiki.map((w) => (
            <Card key={w.url} className="flex gap-4 p-5">
              {safeUrl(w.thumbnail) ? <img src={safeUrl(w.thumbnail)} alt="" className="size-16 shrink-0 rounded-2xl object-cover" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
              <div className="min-w-0">
                <a href={safeUrl(w.url)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[16px] font-semibold tracking-[-0.02em] hover:underline">{w.title}<ExternalLink className="size-3.5 text-fog" /></a>
                {w.description ? <p className="text-[12.5px] text-fog">{w.description}</p> : null}
                <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-snug text-mist">{w.extract}</p>
                <button onClick={() => addAsSource(w)} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground hover:underline"><Plus className="size-3" /> Add as a source</button>
              </div>
            </Card>
          ))}
          {!refs.wiki.length ? <p className="text-[14px] text-mist">No Wikipedia matches.</p> : null}
        </div>
      </section>

      <section>
        <Eyebrow>Research</Eyebrow>
        <h3 className="mt-1 mb-3 text-[22px] font-semibold tracking-[-0.035em]">Papers and articles</h3>
        <Card className="divide-y divide-line">
          {refs.papers.map((p) => (
            <div key={p.url} className="flex flex-col gap-1.5 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <a href={safeUrl(p.url)} target="_blank" rel="noreferrer" className="text-[15px] leading-snug font-semibold tracking-[-0.015em] hover:underline">{p.title}</a>
                <p className="mt-0.5 text-[13px] text-mist">{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                {typeof p.cites === 'number' ? <Pill>{p.cites.toLocaleString()} cites</Pill> : null}
                {safeUrl(p.openAccess) ? <a href={safeUrl(p.openAccess)} target="_blank" rel="noreferrer"><Pill tone="ok">Free PDF</Pill></a> : null}
              </div>
            </div>
          ))}
          {!refs.papers.length ? <p className="px-5 py-4 text-[14px] text-mist">No papers found.</p> : null}
        </Card>
        <p className="mt-3 text-[12px] text-fog">Papers from OpenAlex, with Crossref as a backup. Check a paper before you cite it.</p>
      </section>
    </div>
  );
}
