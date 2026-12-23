'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAllCards, useFocusLog, useLog, useNotebooks, useSettings, useTests } from '@/components/hooks';
import { Bars, Heatmap, prettyDay, Rows } from '@/components/Charts';
import { Button, Card, Empty, Pill, select, StatTile } from '@/components/ui';
import { DEFAULT_RETENTION } from '@/lib/fsrs';
import { addDays, forecast, today } from '@/lib/srs';
import { isLeech } from '@/lib/session';
import { duration, hardest, heatmap, longestStreak, MATURE_DAYS, retention, retentionByWeek, stages, timeSpent } from '@/lib/stats';
import { streak } from '@/lib/store';

const pct = (r: { right: number; n: number }) => (r.n ? `${Math.round((r.right / r.n) * 100)}%` : 'None yet');
const MONTH = 30 * 86400000;

export default function Progress() {
  const books = useNotebooks(), everyCard = useAllCards(), everyLog = useLog(), focus = useFocusLog(), tests = useTests(), settings = useSettings();
  const [nb, setNb] = useState('');
  const d = useMemo(() => {
    if (!books || !everyCard || !everyLog || !focus || !tests || !settings) return null;
    const cards = nb ? everyCard.filter((c) => c.notebookId === nb) : everyCard;
    const log = nb ? everyLog.filter((l) => l.notebookId === nb) : everyLog;
    const since = Date.now() - MONTH;
    const month = log.filter((l) => l.at >= since);
    return {
      cards, log, month, weeks: retentionByWeek(log), heat: heatmap(log), next: forecast(cards, 30), stage: stages(cards), hard: hardest(cards),
      target: settings.retention ?? DEFAULT_RETENTION,
      focusMin: focus.filter((f) => f.at >= since).reduce((a, f) => a + f.minutes, 0),
      books: books.filter((b) => !b.archived).map((b) => {
        const mine = everyCard.filter((c) => c.notebookId === b.id), s = stages(mine), t = tests.filter((x) => x.notebookId === b.id).at(-1);
        return { b, n: mine.length, learned: s.young + s.mature, kept: retention(everyLog.filter((l) => l.notebookId === b.id && l.at >= since)), test: t ? `${Math.round((t.right / t.total) * 100)}%` : 'None' };
      }),
    };
  }, [books, everyCard, everyLog, focus, tests, settings, nb]);

  if (!d || !books) return <div className="skeleton h-[480px] rounded-[32px]" />;
  if (!books.length) return <Empty title="Nothing to show yet" text="Make a notebook and review a few cards. Your progress shows up here."><Link href="/"><Button>Go to the library</Button></Link></Empty>;
  const kept = retention(d.month);
  const due = d.next.reduce((a, b) => a + b, 0);
  const hardTitle = (id: string) => books.find((b) => b.id === id)?.title;

  return (
    <div className="rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[38px] leading-tight font-semibold tracking-[-0.05em]">Progress</h1>
        <select value={nb} onChange={(e) => setNb(e.target.value)} aria-label="Notebook" className={select}>
          <option value="">All notebooks</option>{books.filter((b) => !b.archived).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Remembered, 30 days" value={kept.n ? pct(kept) : '–'} note={kept.n ? `${kept.n} reviews of learned cards. Your target is ${Math.round(d.target * 100)}%.` : 'Counts from the second day a card comes back.'} />
        <StatTile label="Day streak" value={streak(d.log)} note={`Longest: ${longestStreak(d.log)}`} />
        <StatTile label="Review time, 30 days" value={duration(timeSpent(d.month))} note={`${d.month.length.toLocaleString()} answers`} />
        <StatTile label="Focus time, 30 days" value={duration(d.focusMin * 60000)} note="From the focus timer, all notebooks" />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Panel title="Do you remember it when it comes back?">
          <Bars name="Remembered per week" max={1} axis={(v) => `${Math.round(v * 100)}%`} mark={{ value: d.target, label: 'Target' }}
            summary="First answers on learned cards, by week"
            bars={d.weeks.map((w, i) => ({ label: `${prettyDay(w.from, { day: 'numeric', month: 'short' })} to ${prettyDay(w.to, { day: 'numeric', month: 'short' })}`, value: w.n ? w.right / w.n : null, text: w.n ? `${pct(w)} of ${w.n}` : 'No reviews', tick: i % 4 === 0 ? prettyDay(w.from, { day: 'numeric', month: 'short' }) : i === d.weeks.length - 1 ? 'Now' : undefined }))} />
        </Panel>
        <Panel title="Coming up">
          <Bars name="Cards due per day" max={Math.max(4, Math.ceil(Math.max(...d.next) / 2) * 2)} axis={(v) => String(Math.round(v))}
            summary={`${due} review${due === 1 ? '' : 's'} due in the next 30 days`}
            bars={d.next.map((n, i) => { const day = addDays(today(), i); return { label: i ? prettyDay(day) : 'Today', value: n, text: `${n} due`, tick: i % 7 === 0 ? (i ? prettyDay(day, { day: 'numeric', month: 'short' }) : 'Today') : undefined }; })} />
        </Panel>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Activity"><Heatmap weeks={d.heat} /></Panel>
        <Panel title="Where your cards are">
          <Rows rows={[
            { label: 'New', value: d.stage.fresh }, { label: 'Learning', value: d.stage.learning },
            { label: 'Known', note: `Gap under ${MATURE_DAYS} days`, value: d.stage.young }, { label: 'Long term', note: `Gap of ${MATURE_DAYS} days or more`, value: d.stage.mature },
            ...(d.stage.suspended ? [{ label: 'Paused', value: d.stage.suspended }] : []),
          ]} />
        </Panel>
      </div>

      <div className="mt-3">
        <Panel title="Hardest cards" action={d.hard.length ? <Button asChild size="sm" variant="line"><Link href={`/review?mode=weak&n=20${nb ? `&nb=${nb}` : ''}`}>Practice these <ArrowRight className="size-3.5" /></Link></Button> : null}>
          {d.hard.length ? (
            <ul className="divide-y divide-line">
              {d.hard.map((c) => (
                <li key={c.id}><Link href={`/n/${c.notebookId}?tab=cards&q=${encodeURIComponent(c.front.slice(0, 80))}`} className="flex items-center justify-between gap-4 py-3 hover:underline">
                  <span className="min-w-0"><span className="block truncate text-[14.5px]">{c.front}</span><span className="block truncate text-[12.5px] text-muted-foreground">{hardTitle(c.notebookId)}</span></span>
                  <span className="flex shrink-0 items-center gap-2 text-[12.5px] text-muted-foreground">{isLeech(c) ? <Pill>Rewrite it</Pill> : null}Missed {c.srs.lapses}x</span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-muted-foreground">No learned card has been missed yet.</p>}
        </Panel>
      </div>

      {!nb ? (
        <div className="mt-3">
          <Panel title="By notebook">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[14px]">
                <thead><tr className="text-left text-[12.5px] text-muted-foreground">{['Notebook', 'Cards', 'Learned', 'Remembered, 30 days', 'Last test'].map((h, i) => <th key={h} scope="col" className={`pb-2 font-normal ${i ? 'pl-4 text-right' : ''}`}>{h}</th>)}</tr></thead>
                <tbody>{d.books.map(({ b, n, learned, kept: k, test }) => (
                  <tr key={b.id} className="border-t border-line tabular-nums">
                    <th scope="row" className="max-w-[260px] truncate py-3 text-left font-medium"><Link href={`/n/${b.id}`} className="hover:underline">{b.title}</Link></th>
                    <td className="py-3 pl-4 text-right">{n}</td><td className="py-3 pl-4 text-right">{n ? `${Math.round((learned / n) * 100)}%` : '–'}</td><td className="py-3 pl-4 text-right">{pct(k)}</td><td className="py-3 pl-4 text-right">{test}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="min-w-0 p-5 sm:p-7">
      <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-[19px] font-semibold tracking-[-0.03em]">{title}</h2>{action}</div>
      {children}
    </Card>
  );
}
