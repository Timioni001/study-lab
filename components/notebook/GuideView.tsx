'use client';
import { useEffect, useState } from 'react';
import { ExternalLink, Pause, RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import type { Notebook } from '@/lib/types';
import { Button, Card, Empty, Eyebrow, Spinner } from '../ui';

export function GuideView({ nb, building, onBuild }: { nb: Notebook; building: boolean; onBuild: () => void }) {
  const g = nb.guide;
  if (!g) {
    return building ? <GuideSkeleton /> : (
      <Empty title="No study guide yet" text="Build a study guide, flashcards and a practice test from your sources in one go.">
        <Button onClick={onBuild} disabled={!nb.sources.length}><Sparkles className="size-4" /> Build study set</Button>
      </Empty>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Card className="p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <Eyebrow>Overview</Eyebrow>
            <Listen text={[g.overview, ...g.keyPoints, ...g.sections.flatMap((s) => [s.heading, ...s.points])].join('. ')} />
          </div>
          <p className="prose-study mt-3 text-[16.5px] leading-relaxed">{g.overview}</p>
        </Card>

        <Card className="p-6 sm:p-8">
          <Eyebrow>Key points</Eyebrow>
          <ol className="mt-4 space-y-3">
            {g.keyPoints.map((p, i) => (
              <li key={i} className="flex gap-4 text-[15px] leading-relaxed">
                <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        </Card>

        {g.sections.map((s, i) => (
          <Card key={i} className="p-6 sm:p-8">
            <h3 className="text-[20px] font-semibold tracking-[-0.03em]"><span className="mr-2 font-mono text-[0.7em] font-normal text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>{s.heading}</h3>
            <ul className="prose-study mt-3 space-y-2 text-[15px] text-ink/90">
              {s.points.map((p, j) => <li key={j} className="relative pl-4 before:absolute before:top-[0.7em] before:left-0 before:size-1.5 before:rounded-full before:bg-line-2">{p}</li>)}
            </ul>
          </Card>
        ))}

        {g.why.length ? (
          <Card className="p-6 sm:p-8">
            <Eyebrow>Ask why</Eyebrow>
            <p className="mt-2 text-[13.5px] text-mist">Answer each one in your head or out loud before you open it. If you cannot, that is the gap to study.</p>
            <div className="mt-4 divide-y divide-line">
              {g.why.map((w, i) => <Why key={i} q={w.q} a={w.a} />)}
            </div>
          </Card>
        ) : null}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-[132px] lg:self-start">
        <Card className="p-5">
          <Eyebrow>Concepts</Eyebrow>
          <dl className="mt-3 space-y-3.5">
            {g.concepts.map((c, i) => (
              <div key={i}>
                <dt className="flex items-center justify-between gap-2 text-[14px] font-semibold tracking-[-0.01em]">
                  {c.term}
                  <a href={`https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(c.term)}`} target="_blank" rel="noreferrer" className="text-fog hover:text-ink" aria-label={`Look up ${c.term} on Wikipedia`}><ExternalLink className="size-3.5" /></a>
                </dt>
                <dd className="mt-0.5 text-[13.5px] leading-snug text-mist">{c.definition}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {g.confusions.length ? (
          <Card className="p-5">
            <Eyebrow>Easy to confuse</Eyebrow>
            <p className="mt-1.5 text-[12.5px] text-fog">Your reviews mix these on purpose.</p>
            <div className="mt-3 space-y-3">
              {g.confusions.map((c, i) => (
                <div key={i} className="rounded-2xl bg-surface-2 p-3.5">
                  <p className="text-[13.5px] font-semibold">{c.a} <span className="font-mono text-[0.7em] font-normal text-muted-foreground">vs</span> {c.b}</p>
                  <p className="mt-1 text-[13px] leading-snug text-mist">{c.difference}</p>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onBuild} disabled={building} className="w-full">
          {building ? <Spinner /> : <RefreshCw className="size-3.5" />} Rebuild the study set
        </Button>
      </aside>
    </div>
  );
}

function Why({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="py-3.5">
      <p className="text-[15px] font-medium">{q}</p>
      {open ? <p className="rise mt-2 text-[14.5px] leading-relaxed text-mist">{a}</p>
        : <button onClick={() => setOpen(true)} className="mt-2 text-[13px] font-medium text-foreground hover:underline">I have an answer, show me</button>}
    </div>
  );
}

function Listen({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    setOk('speechSynthesis' in window);
    return () => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); };
  }, []);
  if (!ok) return null;
  return (
    <Button variant="soft" size="sm" onClick={() => {
      if (on) { speechSynthesis.cancel(); setOn(false); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.02;
      u.onend = () => setOn(false);
      speechSynthesis.speak(u);
      setOn(true);
    }}>
      {on ? <Pause className="size-3.5" /> : <Volume2 className="size-3.5" />} {on ? 'Stop' : 'Listen'}
    </Button>
  );
}

function GuideSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">{[160, 260, 200].map((h, i) => <div key={i} className="skeleton rounded-[24px]" style={{ height: h }} />)}</div>
      <div className="skeleton h-[420px] rounded-[24px]" />
    </div>
  );
}
