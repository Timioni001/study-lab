'use client';
import { Fragment, useState } from 'react';
import { ArrowUp, Plus } from 'lucide-react';
import type { Notebook } from '@/lib/types';
import { askSources, type Answer } from '@/lib/ai';
import { addCards } from '@/lib/store';
import { Button, Card, Spinner } from '../ui';
import { toast } from '../Toast';

type Turn = { q: string; a?: Answer; engine?: 'ai' | 'local' };

function Cited({ text, onCite }: { text: string; onCite: (n: number) => void }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[(\d+)\]$/);
        return m ? <button key={i} onClick={() => onCite(Number(m[1]))} className="mx-0.5 inline-grid size-[18px] place-items-center rounded-full bg-ink align-[2px] text-[10.5px] font-semibold text-background">{m[1]}</button> : <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

export function AskView({ nb }: { nb: Notebook }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const suggestions = [...(nb.guide?.why ?? []).slice(0, 2).map((w) => w.q), ...(nb.guide?.concepts ?? []).slice(0, 2).map((c) => `What is ${c.term}?`)].slice(0, 4);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setQ('');
    setBusy(true);
    setTurns((t) => [...t, { q: question }]);
    const r = await askSources(nb, question);
    setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a: r.data, engine: r.engine } : x)));
    setBusy(false);
    if (r.note) toast(r.note, 'warn');
  }

  return (
    <div className="mx-auto max-w-3xl">
      {!turns.length ? (
        <div className="py-6 text-center">
          <h3 className="text-[26px] font-semibold tracking-[-0.04em]">Ask your sources</h3>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-mist">Answers come only from what you added, with the passage they came from. Try to answer in your head first.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {suggestions.map((s) => <button key={s} onClick={() => ask(s)} className="max-w-full truncate rounded-full border border-line bg-surface px-4 py-2 text-[13px] text-mist hover:border-ink/30 hover:text-ink">{s}</button>)}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {turns.map((t, i) => (
            <div key={i} className="space-y-3">
              <div className="flex justify-end"><p className="max-w-[85%] rounded-[20px] rounded-br-md bg-ink px-4 py-2.5 text-[14.5px] text-background">{t.q}</p></div>
              {t.a ? (
                <Card className="p-5">
                  <p className="text-[15px] leading-relaxed"><Cited text={t.a.answer} onCite={(n) => setOpen(`${i}:${n}`)} /></p>
                  {t.a.followUp ? (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3">
                      <p className="text-[13.5px]"><span className="font-semibold">Test yourself:</span> {t.a.followUp}</p>
                      <Button size="sm" variant="line" onClick={async () => { const n = await addCards(nb.id, [{ front: t.a!.followUp!, back: t.a!.answer.replace(/\[\d+\]/g, '').trim(), type: 'why', topic: 'Ask' }]); toast(n ? 'Added as a card.' : 'Already a card.', 'ok'); }}><Plus className="size-3.5" /> Card</Button>
                    </div>
                  ) : null}
                  {t.a.passages.length ? (
                    <div className="mt-4 space-y-2">
                      {t.a.passages.map((p, k) => {
                        const key = `${i}:${k + 1}`;
                        const show = open === key || (t.engine === 'local' && k < 3);
                        return (
                          <button key={k} onClick={() => setOpen(open === key ? null : key)} className="block w-full rounded-2xl border border-line px-4 py-3 text-left">
                            <span className="flex items-center gap-2 text-[12px] text-fog"><span className="grid size-[18px] place-items-center rounded-full bg-surface-3 text-[10.5px] font-semibold text-ink">{k + 1}</span>{p.sourceTitle}</span>
                            <span className={show ? 'mt-1.5 block text-[13.5px] leading-relaxed text-ink/85' : 'mt-1 line-clamp-1 block text-[13px] text-mist'}>{p.text}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </Card>
              ) : <div className="skeleton h-28 rounded-[24px]" />}
            </div>
          ))}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="sticky bottom-24 mt-6 flex items-center gap-2 rounded-full border border-line focus-within:border-foreground/40 bg-surface/90 p-1.5 pl-5 shadow-[0_12px_32px_-14px_rgba(11,11,12,.3)] backdrop-blur-xl md:bottom-6">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about your sources" className="flex-1 bg-transparent text-[15px] outline-none focus-visible:outline-none" aria-label="Question" />
        <button type="submit" disabled={!q.trim() || busy} className="bg-foreground text-background grid size-10 place-items-center rounded-full disabled:opacity-40" aria-label="Ask">{busy ? <Spinner /> : <ArrowUp className="size-4" />}</button>
      </form>
    </div>
  );
}
