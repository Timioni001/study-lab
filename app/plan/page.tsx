'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { CalendarPlus, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Card as CardT, Notebook } from '@/lib/types';
import { useAllCards, useNotebooks, useSettings } from '@/components/hooks';
import { prettyDay } from '@/components/Charts';
import { Button, Card, Empty, Meter, select } from '@/components/ui';
import { download } from '@/lib/download';
import { examPlan, examsToIcs, monthGrid } from '@/lib/plan';
import { today } from '@/lib/srs';
import { updateNotebook } from '@/lib/store';

export default function Plan() {
  const books = useNotebooks()?.filter((b) => !b.archived), cards = useAllCards(), settings = useSettings();
  if (!books || !cards || !settings) return <div className="skeleton h-[480px] rounded-[32px]" />;
  if (!books.length) return <Empty title="Nothing to plan yet" text="Make a notebook first. Then set the date you need it by, and this page works out the pace."><Link href="/"><Button>Go to the library</Button></Link></Empty>;
  const day = today();
  const dated = books.filter((b) => b.examDate).sort((a, b) => a.examDate!.localeCompare(b.examDate!));
  const ahead = dated.filter((b) => b.examDate! >= day), past = dated.filter((b) => b.examDate! < day);
  const mine = (b: Notebook) => cards.filter((c) => c.notebookId === b.id);
  const pace = ahead.reduce((a, b) => a + examPlan(mine(b), b.examDate!, day).newPerDay, 0);

  return (
    <div className="rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[38px] leading-tight font-semibold tracking-[-0.05em]">Plan</h1>
        {ahead.length ? <Button variant="line" onClick={() => download('study-lab-exams.ics', examsToIcs(ahead), 'text/calendar')}><CalendarPlus className="size-4" /> Add to calendar app</Button> : null}
      </div>
      {pace > settings.newPerDay ? (
        <p className="mt-4 rounded-2xl border border-ink/25 bg-card px-5 py-4 text-[14px] leading-relaxed">
          Your exams need about <b>{pace} new cards a day</b> and your limit is {settings.newPerDay}. <Link href="/settings" className="underline underline-offset-2">Raise the limit</Link>, or pause the cards you can do without.
        </p>
      ) : null}

      <div className="mt-5 grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-3">
          {ahead.map((b) => <Exam key={b.id} nb={b} cards={mine(b)} day={day} />)}
          {!ahead.length ? <Card className="p-6"><h2 className="text-[19px] font-semibold">No exams set</h2><p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">Set a date for a notebook. You get a daily pace, and review gaps tighten so the last repeat lands before the day.</p></Card> : null}
          <AddExam books={books.filter((b) => !b.examDate || b.examDate < day)} />
          {past.length ? <p className="px-2 text-[13px] text-muted-foreground">Past: {past.map((b) => `${b.title} (${prettyDay(b.examDate!, { day: 'numeric', month: 'short' })})`).join(', ')}</p> : null}
        </div>
        <Month cards={cards} exams={dated} day={day} />
      </div>
    </div>
  );
}

function Exam({ nb, cards, day }: { nb: Notebook; cards: CardT[]; day: string }) {
  const p = examPlan(cards, nb.examDate!, day);
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[19px] leading-snug font-semibold tracking-[-0.03em]"><Link href={`/n/${nb.id}`} className="hover:underline">{nb.title}</Link></h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{prettyDay(nb.examDate!, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="flex items-start gap-1">
          <p className="text-right font-display text-[26px] leading-none font-semibold tracking-[-0.04em]">{p.daysLeft || 'Today'}{p.daysLeft ? <span className="block pt-1 font-sans text-[12px] font-normal tracking-normal text-muted-foreground">day{p.daysLeft === 1 ? '' : 's'} left</span> : null}</p>
          <button onClick={() => updateNotebook(nb.id, { examDate: undefined })} aria-label={`Remove the date for ${nb.title}`} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-4" /></button>
        </div>
      </div>
      {p.total ? (
        <>
          <div className="mt-4 flex justify-between text-[13px]"><span className="text-muted-foreground">Likely recall on the day if you stop now</span><span className="font-semibold tabular-nums">{Math.round(p.ready * 100)}%</span></div>
          <Meter className="mt-2" value={p.ready} />
          <p className="mt-4 text-[14px] leading-relaxed">{p.fresh
            ? <>Start <b>{p.newPerDay} new card{p.newPerDay === 1 ? '' : 's'} a day</b> to have all {p.fresh} going by {prettyDay(p.startBy)}. Keep up the reviews as they come due.</>
            : 'Every card is started. Keep up the reviews as they come due.'}</p>
        </>
      ) : <p className="mt-4 text-[14px] text-muted-foreground">No cards here yet. <Link href={`/n/${nb.id}?tab=cards`} className="text-foreground underline underline-offset-2">Make some</Link> to get a pace.</p>}
    </Card>
  );
}

function AddExam({ books }: { books: Notebook[] }) {
  if (!books.length) return null;
  return (
    <Card className="p-5">
      <form className="flex flex-wrap items-center gap-2" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget, f = new FormData(form);
        await updateNotebook(String(f.get('nb')), { examDate: String(f.get('date')) });
        form.reset();
      }}>
        <select name="nb" aria-label="Notebook" className={`${select} min-w-0 flex-1 basis-40`}>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select>
        <input name="date" type="date" required min={today()} aria-label="Exam date" className={select} />
        <Button type="submit">Set date</Button>
      </form>
    </Card>
  );
}

function Month({ cards, exams, day }: { cards: CardT[]; exams: Notebook[]; day: string }) {
  const [off, setOff] = useState(0);
  const [pick, setPick] = useState(day);
  const [y, m] = day.split('-').map(Number);
  const due = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cards) if (c.srs.state !== 'new' && !c.suspended) { const k = c.srs.due < day ? day : c.srs.due; map.set(k, (map.get(k) ?? 0) + 1); }
    return map;
  }, [cards, day]);
  const grid = monthGrid(y, m - 1 + off);
  const names = grid.slice(0, 7).map((d) => prettyDay(d.day, { weekday: 'short' }));
  const on = (d: string) => exams.filter((b) => b.examDate === d);
  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-[19px] font-semibold tracking-[-0.03em]">{new Date(y, m - 1 + off, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-label="Month before" onClick={() => setOff((o) => o - 1)}><ChevronLeft className="size-4" /></Button>
          <Button size="sm" variant="ghost" aria-label="Month after" onClick={() => setOff((o) => o + 1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {names.map((n) => <span key={n} className="pb-1 text-[11.5px] text-muted-foreground">{n}</span>)}
        {grid.map(({ day: d, inMonth }) => {
          const n = due.get(d) ?? 0, ex = on(d);
          return (
            <button key={d} onClick={() => setPick(d)} aria-pressed={pick === d} aria-label={`${prettyDay(d, { day: 'numeric', month: 'long' })}, ${n} due${ex.length ? `, exam: ${ex.map((b) => b.title).join(', ')}` : ''}`}
              className={clsx('flex aspect-square min-w-0 flex-col items-center justify-center rounded-xl text-[13.5px] tabular-nums transition', ex.length ? 'bg-foreground text-background' : 'hover:bg-accent', !inMonth && 'opacity-35', d === day && !ex.length && 'bg-muted font-semibold', pick === d && 'ring-2 ring-foreground ring-offset-2 ring-offset-card')}>
              {Number(d.slice(8))}
              <span className={clsx('h-3.5 text-[10.5px] leading-3.5 font-normal', ex.length ? 'text-background/75' : 'text-muted-foreground')}>{ex.length ? 'Exam' : n || ''}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 border-t border-line pt-4 text-[13.5px]"><b className="font-semibold">{prettyDay(pick, { weekday: 'long', day: 'numeric', month: 'long' })}.</b> {on(pick).length ? `Exam: ${on(pick).map((b) => b.title).join(', ')}. ` : ''}{due.get(pick) ? `${due.get(pick)} card${due.get(pick) === 1 ? '' : 's'} due.` : 'No cards due.'}</p>
      <p className="mt-1 text-[12px] text-muted-foreground">Small numbers are cards due. They move as you review.</p>
    </Card>
  );
}
