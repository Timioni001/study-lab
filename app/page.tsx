'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, BrainCircuit, CalendarClock, FileText, Flame, Plus, Shuffle, Target } from 'lucide-react';
import { Button, Card, Eyebrow, Meter, Pill } from '@/components/ui';
import { NewNotebook, useSampleNotebook } from '@/components/NewNotebook';
import { useAllCards, useLog, useNotebooks } from '@/components/hooks';
import { forecast, isDue, TARGET_ACCURACY, today } from '@/lib/srs';
import { streak } from '@/lib/store';
import type { Card as CardT, Notebook } from '@/lib/types';

export default function Home() {
  const notebooks = useNotebooks();
  const cards = useAllCards();
  const [open, setOpen] = useState(false);
  const sample = useSampleNotebook();
  if (!notebooks) return <div className="skeleton h-[420px] rounded-[32px]" />;
  return (
    <>
      {notebooks.length ? <Dashboard notebooks={notebooks} cards={cards ?? []} onNew={() => setOpen(true)} /> : <Landing onNew={() => setOpen(true)} onSample={sample} />}
      <NewNotebook open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/* ---------------- First visit ---------------- */

function Landing({ onNew, onSample }: { onNew: () => void; onSample: () => void }) {
  return (
    <div className="rise">
      <section className="relative overflow-hidden rounded-[32px] bg-surface-2 px-5 pt-14 pb-36 text-center sm:px-10 sm:pt-20 sm:pb-44">
        <Lines />
        <a href="https://x.com/0x_TIMii" target="_blank" rel="noreferrer" className="relative inline-flex items-center gap-2 rounded-full bg-surface py-1 pr-3.5 pl-1 text-[12.5px] font-medium shadow-[0_1px_2px_rgba(11,11,12,.08)]">
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-white">New</span> Built on the guide 1.3K people liked
        </a>
        <h1 className="relative mx-auto mt-6 max-w-[820px] text-[44px] leading-[0.98] font-semibold tracking-[-0.055em] sm:text-[76px]">
          Learn faster and <span className="serif-em text-[1.08em]">forget less</span>
        </h1>
        <p className="relative mx-auto mt-5 max-w-[520px] text-[16px] leading-relaxed text-mist sm:text-[17px]">
          Drop in a PDF or your notes. Get a study guide, flashcards and a practice test, then review them on the schedule the research says works.
        </p>
        <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" onClick={onNew}><Plus className="size-4" /> Add a PDF</Button>
          <Button size="lg" variant="line" onClick={onSample}>Try it with the guide <ArrowRight className="size-4" /></Button>
        </div>
        <p className="relative mt-4 text-[12.5px] text-fog">No account. Your files stay in your browser.</p>
      </section>

      <Card className="soft-shadow relative z-10 mx-auto -mt-24 grid max-w-[880px] divide-line sm:-mt-28 sm:grid-cols-3 sm:divide-x">
        {[
          { icon: BrainCircuit, title: 'Recall before you review', text: 'Every card asks you to answer before you flip. Testing beat rereading 61% to 40% a week later.' },
          { icon: CalendarClock, title: 'Gaps that grow', text: 'Right three times in the first session, then 1 day, 6 days and wider. A miss resets the gap.' },
          { icon: Shuffle, title: 'Mixed and hard enough', text: 'Reviews mix topics and track your score against an 85% target, so practice stays hard but winnable.' },
        ].map((f) => (
          <div key={f.title} className="flex flex-col items-center px-6 py-7 text-center">
            <span className="grid size-11 place-items-center rounded-full border border-line"><f.icon className="size-[18px]" strokeWidth={1.7} /></span>
            <h3 className="mt-3 text-[15px] font-semibold tracking-[-0.02em]">{f.title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-mist">{f.text}</p>
          </div>
        ))}
      </Card>

      <section className="mt-20 grid gap-4 md:grid-cols-[1.1fr_1fr]">
        <div>
          <Eyebrow>What you get</Eyebrow>
          <h2 className="mt-2 text-[34px] leading-[1.02] font-semibold tracking-[-0.045em] sm:text-[44px]">One PDF in. <span className="text-fog">A full study set out.</span></h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-mist">Like NotebookLM, but built to make it stick. Everything you make goes into a review queue that follows the 20 rules in the guide.</p>
          <div className="mt-6 flex gap-2"><Button onClick={onNew}>Start a notebook</Button><Link href="/method"><Button variant="soft">Read the method</Button></Link></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['Study guide', 'Overview, key points, concepts, why questions and the ideas easy to confuse.'],
            ['Flashcards', 'Question, fill the gap and why cards, typed answers checked for you.'],
            ['Practice tests', 'Mixed multiple choice and short answers with the reason behind each one.'],
            ['Ask your sources', 'Answers that cite the passage they come from.'],
            ['Blank page recall', 'Write what you remember, see what you missed.'],
            ['References', 'Wikipedia and research papers on each key concept.'],
          ].map(([t, d], i) => (
            <Card key={t} className={i === 0 ? 'bg-ink text-white border-ink p-4' : 'p-4'}>
              <p className="text-[14px] font-semibold tracking-[-0.02em]">{t}</p>
              <p className={i === 0 ? 'mt-1 text-[12.5px] leading-snug text-white/70' : 'mt-1 text-[12.5px] leading-snug text-mist'}>{d}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-20 rounded-[32px] border border-line bg-surface px-6 py-12 text-center sm:px-12">
        <p className="font-serif text-[15px] tracking-[0.2em] text-accent uppercase">Rule</p>
        <p className="mx-auto mt-3 max-w-2xl font-serif text-[28px] leading-tight font-medium italic sm:text-[36px]">Recall it, space it, mix it, and judge it by a test taken days later.</p>
        <p className="mt-4 text-[13px] text-fog">From <a className="underline decoration-line-2 underline-offset-4 hover:text-ink" href="https://x.com/0x_TIMii" target="_blank" rel="noreferrer">How to learn any skill faster and forget less</a> by @0x_TIMii</p>
      </section>
    </div>
  );
}

function Lines() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-[46%] hidden h-[260px] w-full text-line-2 sm:block" viewBox="0 0 1200 260" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
      <path d="M0 40 H170 a70 70 0 0 1 70 70 V260" />
      <path d="M1200 40 H1030 a70 70 0 0 0 -70 70 V260" />
      <circle cx="70" cy="40" r="6" fill="var(--color-surface-2)" /><circle cx="240" cy="150" r="6" fill="var(--color-surface-2)" />
      <circle cx="1130" cy="40" r="6" fill="var(--color-surface-2)" /><circle cx="960" cy="150" r="6" fill="var(--color-surface-2)" />
    </svg>
  );
}

/* ---------------- Returning ---------------- */

function Dashboard({ notebooks, cards, onNew }: { notebooks: Notebook[]; cards: CardT[]; onNew: () => void }) {
  const log = useLog() ?? [];
  const d = today();
  const due = cards.filter((c) => isDue(c, d)).length;
  const fresh = cards.filter((c) => c.srs.state === 'new').length;
  const week = log.filter((l) => l.firstTry && l.at > Date.now() - 7 * 86400000);
  const acc = week.length ? week.filter((l) => l.correct).length / week.length : 0;
  const fc = useMemo(() => forecast(cards, 7), [cards]);
  const max = Math.max(1, ...fc);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="rise">
      <section className="relative overflow-hidden rounded-[32px] bg-surface-2 px-5 py-8 sm:px-10 sm:py-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Eyebrow>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Eyebrow>
            <h1 className="mt-2 text-[38px] leading-[1] font-semibold tracking-[-0.05em] sm:text-[56px]">{hello}.</h1>
            <p className="mt-3 max-w-md text-[15px] text-mist">
              {due ? <>You have <b className="text-ink">{due} card{due === 1 ? '' : 's'}</b> due. Review them before anything new, the steepest loss comes first.</>
                : fresh ? <>Nothing is due. You have <b className="text-ink">{fresh} new card{fresh === 1 ? '' : 's'}</b> ready to learn.</>
                : 'Nothing is due today. Add a source or come back tomorrow.'}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/review"><Button size="lg">{due ? `Review ${due}` : fresh ? 'Learn new cards' : 'Open review'} <ArrowRight className="size-4" /></Button></Link>
            <Button size="lg" variant="line" onClick={onNew} aria-label="New notebook"><Plus className="size-4" /><span className="max-sm:hidden">New notebook</span></Button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Layers2} label="Due today" value={due} />
          <Stat icon={Flame} label="Day streak" value={streak(log)} />
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12.5px] text-mist"><span className="flex items-center gap-1.5"><Target className="size-3.5" /> 7 day accuracy</span><span className="text-fog">target 85%</span></div>
            <p className="mt-1.5 font-display text-[30px] font-semibold tracking-[-0.04em] tabular-nums">{week.length ? `${Math.round(acc * 100)}%` : '–'}</p>
            <Meter className="mt-2" value={acc} target={TARGET_ACCURACY} />
          </Card>
          <Card className="p-4">
            <p className="text-[12.5px] text-mist">Next 7 days</p>
            <div className="mt-3 flex h-[52px] items-end gap-1.5">
              {fc.map((n, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div className={i === 0 ? 'w-full rounded-md bg-accent' : 'w-full rounded-md bg-ink/80'} style={{ height: `${Math.max(3, (n / max) * 40)}px` }} title={`${n} due`} />
                  <span className="text-[9.5px] text-fog">{i === 0 ? 'T' : new Date(Date.now() + i * 86400000).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <div className="mt-10 mb-4 flex items-end justify-between">
        <h2 className="text-[24px] font-semibold tracking-[-0.04em]">Notebooks</h2>
        <Button variant="ghost" size="sm" onClick={onNew}><Plus className="size-3.5" /> New</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {notebooks.map((n) => <NotebookCard key={n.id} nb={n} cards={cards.filter((c) => c.notebookId === n.id)} />)}
        <button onClick={onNew} className="dot-grid flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-[24px] border border-dashed border-line-2 text-mist transition hover:border-ink/40 hover:text-ink">
          <span className="grid size-10 place-items-center rounded-full bg-surface shadow-[0_1px_2px_rgba(11,11,12,.1)]"><Plus className="size-4" /></span>
          <span className="text-[14px] font-medium">New notebook</span>
        </button>
      </div>
    </div>
  );
}

function Layers2(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}><rect x="4" y="7" width="13" height="13" rx="2" /><path d="M8 4h10a2 2 0 0 1 2 2v10" /></svg>;
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-[12.5px] text-mist"><Icon className="size-3.5" /> {label}</p>
      <p className="mt-1.5 font-display text-[30px] font-semibold tracking-[-0.04em] tabular-nums">{value}</p>
    </Card>
  );
}

function NotebookCard({ nb, cards }: { nb: Notebook; cards: CardT[] }) {
  const d = today();
  const due = cards.filter((c) => isDue(c, d)).length;
  const learned = cards.filter((c) => c.srs.state === 'review').length;
  const pages = nb.sources.reduce((a, s) => a + (s.pages ?? 0), 0);
  return (
    <Link href={`/n/${nb.id}`} className="group flex min-h-[176px] flex-col rounded-[24px] border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(11,11,12,.35)]">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl text-white" style={{ background: `oklch(0.42 0.09 ${nb.hue})` }}><FileText className="size-[18px]" strokeWidth={1.8} /></span>
        {due ? <Pill tone="accent">{due} due</Pill> : cards.length ? <Pill>{learned}/{cards.length} learned</Pill> : <Pill>No cards yet</Pill>}
      </div>
      <h3 className="mt-4 line-clamp-2 text-[17px] leading-snug font-semibold tracking-[-0.025em]">{nb.title}</h3>
      <p className="mt-auto pt-3 text-[12.5px] text-fog">
        {nb.sources.length} source{nb.sources.length === 1 ? '' : 's'}{pages ? ` · ${pages} pages` : ''} · {cards.length} cards
      </p>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-ink" style={{ width: `${cards.length ? (learned / cards.length) * 100 : 0}%` }} /></div>
    </Link>
  );
}
