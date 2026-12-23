'use client';
import { useState } from 'react';
import { clsx } from 'clsx';
import { Check, X } from 'lucide-react';
import type { Notebook } from '@/lib/types';
import { checkRecall, type RecallResult } from '@/lib/ai';
import { addCards } from '@/lib/store';
import { Button, Card, Empty, Eyebrow, Meter, Spinner } from '../ui';
import { toast } from '../Toast';

/** Guide rule 03: close the book, write what you know, then check it. */
export function RecallView({ nb }: { nb: Notebook }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<RecallResult | null>(null);
  const points = nb.guide?.keyPoints ?? [];

  if (!points.length) return <Empty title="Build the study guide first" text="Blank page recall checks what you write against the key points in your study guide." />;

  if (res) {
    const hit = res.covered.filter(Boolean).length;
    const missed = points.filter((_, i) => !res.covered[i]);
    return (
      <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-[1fr_1.2fr]">
        <Card className="p-6">
          <Eyebrow>You covered</Eyebrow>
          <p className="mt-2 font-display text-[54px] leading-none font-semibold tracking-[-0.05em] tabular-nums">{hit}<span className="text-fog">/{points.length}</span></p>
          <Meter className="mt-4" value={hit / points.length} />
          <p className="mt-4 text-[14.5px] leading-relaxed">{res.next}</p>
          {res.errors.length ? (
            <div className="mt-4 rounded-2xl bg-muted p-4 text-[13.5px] text-foreground">
              <p className="font-semibold">Check these against the source</p>
              <ul className="mt-1 list-disc pl-4">{res.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {missed.length ? <Button onClick={async () => {
              const n = await addCards(nb.id, missed.map((m) => ({ front: `Recall this key point: ${m.split(' ').slice(0, 6).join(' ')}...`, back: m, type: 'qa' as const, topic: 'Key points' })));
              toast(n ? `Added ${n} cards for what you missed.` : 'Those are already in your cards.', 'ok');
            }}>Make cards from what you missed</Button> : null}
            <Button variant="line" onClick={() => { setRes(null); setText(''); }}>Try again</Button>
          </div>
        </Card>
        <Card className="p-6">
          <Eyebrow>Key points</Eyebrow>
          <ul className="mt-3 space-y-2.5">
            {points.map((p, i) => (
              <li key={i} className={clsx('flex gap-3 text-[14px] leading-snug', !res.covered[i] && 'text-mist')}>
                <span className={clsx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full', res.covered[i] ? 'bg-foreground text-background' : 'bg-muted text-foreground')}>{res.covered[i] ? <Check className="size-3" /> : <X className="size-3" />}</span>
                {p}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  return (
    <Card className="mx-auto max-w-3xl p-6 sm:p-8">
      <Eyebrow>Blank page recall</Eyebrow>
      <h3 className="mt-2 text-[24px] leading-tight font-semibold tracking-[-0.035em]">Close the book. Write everything you remember about {nb.title}.</h3>
      <p className="mt-2 text-[14px] text-mist">Do not look at your notes. Bullet points are fine. Study Lab checks it against the {points.length} key points and shows what you missed.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} autoFocus placeholder="Start writing..." className="mt-5 w-full resize-y rounded-2xl border border-line bg-canvas px-4 py-3.5 text-[15px] leading-relaxed outline-none focus:border-ink/40" />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[12.5px] text-fog">{text.trim() ? `${text.trim().split(/\s+/).length} words` : 'A wrong guess still helps, as long as you check it.'}</span>
        <Button disabled={text.trim().length < 20 || busy} onClick={async () => {
          setBusy(true);
          const r = await checkRecall(nb, text, points);
          setBusy(false);
          setRes(r.data);
          if (r.note) toast(r.note, 'warn');
        }}>{busy ? <Spinner /> : null} Check it</Button>
      </div>
    </Card>
  );
}
