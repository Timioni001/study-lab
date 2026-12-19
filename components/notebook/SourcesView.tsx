'use client';
import { useState } from 'react';
import { ExternalLink, FileText, Globe, Trash2, Type } from 'lucide-react';
import type { Notebook, Source } from '@/lib/types';
import { safeUrl } from '@/lib/utils';
import { getNotebook, saveNotebook } from '@/lib/store';
import { AddSources } from '../AddSources';
import { Button, Card, Eyebrow, Sheet } from '../ui';
import { toast } from '../Toast';

const ICON = { pdf: FileText, file: FileText, text: Type, wiki: Globe };

export function SourcesView({ nb }: { nb: Notebook }) {
  const [view, setView] = useState<Source | null>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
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
        <div className="max-h-[70dvh] overflow-y-auto rounded-2xl bg-surface p-5 text-[14.5px] leading-relaxed whitespace-pre-wrap">{view?.text}</div>
      </Sheet>
    </div>
  );
}
