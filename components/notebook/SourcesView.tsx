'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileText, Globe, Layers, Search, Trash2, Type } from 'lucide-react';
import type { Notebook, Source } from '@/lib/types';
import { safeUrl } from '@/lib/utils';
import { getNotebook, saveNotebook } from '@/lib/store';
import { AddSources } from '../AddSources';
import { EditCard, type Draft } from '../EditCard';
import { Button, Card, Eyebrow, Sheet } from '../ui';
import { toast } from '../Toast';

const ICON = { pdf: FileText, file: FileText, text: Type, wiki: Globe };

export function SourcesView({ nb, open }: { nb: Notebook; open?: string | null }) {
  const [view, setView] = useState<Source | null>(null);
  // A search result links straight to the source.
  useEffect(() => { if (open) setView(nb.sources.find((s) => s.id === open) ?? null); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-2.5">
        {nb.sources.map((s) => {
          const Icon = ICON[s.kind];
          const words = s.text.split(/\s+/).length;
          return (
            <Card key={s.id} className="flex items-center gap-4 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2"><Icon className="size-[18px]" strokeWidth={1.7} /></span>
              <button onClick={() => setView(s)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-[15px] font-medium">{s.title}</p>
                <p className="text-[12.5px] text-fog">{s.pages ? `${s.pages} pages · ` : ''}{words.toLocaleString()} words</p>
              </button>
              {safeUrl(s.url) ? <a href={safeUrl(s.url)} target="_blank" rel="noreferrer" className="text-fog hover:text-ink" aria-label="Open original"><ExternalLink className="size-4" /></a> : null}
              <Button size="sm" variant="ghost" aria-label={`Remove ${s.title}`} onClick={async () => {
                if (!confirm(`Remove ${s.title}? Cards made from it stay.`)) return;
                const fresh = await getNotebook(nb.id);
                if (fresh) await saveNotebook({ ...fresh, sources: fresh.sources.filter((x) => x.id !== s.id) });
              }}><Trash2 className="size-4" /></Button>
            </Card>
          );
        })}
      </div>
      <Card className="p-5 lg:self-start">
        <Eyebrow>Add a source</Eyebrow>
        <p className="mt-1 mb-4 text-[13.5px] text-mist">After adding, rebuild the study set or make more cards to use it.</p>
        <AddSources onAdd={async (list) => {
          const fresh = await getNotebook(nb.id);
          if (!fresh) return;
          await saveNotebook({ ...fresh, sources: [...fresh.sources, ...list] });
          toast(`Added ${list.length} source${list.length === 1 ? '' : 's'}.`, 'ok');
        }} />
      </Card>
      <Sheet open={!!view} onClose={() => setView(null)} title={view?.title ?? ''} wide>
        {view ? <Reader key={view.id} nb={nb} source={view} /> : null}
      </Sheet>
    </div>
  );
}

/** The source text with search, and a way to turn a selected passage into a card. */
function Reader({ nb, source }: { nb: Notebook; source: Source }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const low = source.text.toLowerCase(), out: number[] = [];
    for (let i = low.indexOf(s); i >= 0 && out.length < 500; i = low.indexOf(s, i + s.length)) out.push(i);
    return out;
  }, [q, source.text]);
  const n = q.trim().length;
  useEffect(() => { box.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'center' }); }, [at, hits]);
  const parts: React.ReactNode[] = [];
  let from = 0;
  hits.forEach((h, i) => {
    parts.push(source.text.slice(from, h), <mark key={h} data-on={i === at || undefined} className={i === at ? 'rounded bg-foreground text-background' : 'rounded bg-foreground/15 text-foreground'}>{source.text.slice(h, h + n)}</mark>);
    from = h + n;
  });
  parts.push(source.text.slice(from));
  const read = () => {
    const sel = window.getSelection();
    setPicked(sel && box.current?.contains(sel.anchorNode) ? sel.toString().replace(/\s+/g, ' ').trim() : '');
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 basis-52 items-center gap-2 rounded-full border border-line px-4 py-2">
          <Search className="size-4 text-fog" />
          <input value={q} aria-label="Find in this source" placeholder="Find in this source" onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={(e) => { if (e.key === 'Enter' && hits.length) { e.preventDefault(); setAt((at + (e.shiftKey ? hits.length - 1 : 1)) % hits.length); } }} className="w-full min-w-0 bg-transparent text-[14px] outline-none focus-visible:outline-none" />
          {n > 1 ? <span className="shrink-0 text-[12px] text-fog tabular-nums">{hits.length ? `${at + 1} of ${hits.length}` : 'None'}</span> : null}
        </label>
        {/* Pointer down would clear the selection before the click lands. */}
        <Button size="sm" variant="line" disabled={!picked} onPointerDown={(e) => e.preventDefault()} onClick={() => setDraft({ back: picked.slice(0, 1000) })}><Layers className="size-3.5" /> {picked ? 'Make a card' : 'Select text for a card'}</Button>
      </div>
      <div ref={box} onPointerUp={() => setTimeout(read)} onKeyUp={read} onTouchEnd={() => setTimeout(read, 50)} tabIndex={0} className="max-h-[62dvh] overflow-y-auto rounded-2xl bg-surface-2 p-5 text-[14.5px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{parts}</div>
      <EditCard notebookId={nb.id} open={!!draft} draft={draft ?? undefined} onClose={() => setDraft(null)} />
    </div>
  );
}
