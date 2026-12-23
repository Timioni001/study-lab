'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Archive, ArrowRight, ArrowUpRight, BookOpenText, BrainCircuit, CalendarClock, Dumbbell, FileText, Flame, Pin, Plus, Search, Shuffle, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Choice, Ring, select } from '@/components/ui';
import { Practice } from '@/components/Practice';
import { newLeft } from '@/lib/session';
import { useSampleNotebook } from '@/components/NewNotebook';
import { openNewNotebook } from '@/components/Nav';
import { useAllCards, useLog, useNotebooks, useSettings } from '@/components/hooks';
import { daysBetween, forecast, isDue, TARGET_ACCURACY, today } from '@/lib/srs';
import { streak } from '@/lib/store';
import { cn } from '@/lib/utils';
import type { Card as CardT, Notebook, ReviewLog } from '@/lib/types';

export default function Home() {
  const notebooks = useNotebooks();
  const cards = useAllCards();
  const sample = useSampleNotebook();
  if (!notebooks) return <div className="skeleton h-[480px] rounded-[32px]" />;
  return notebooks.length ? <Dashboard notebooks={notebooks} cards={cards ?? []} /> : <Landing onSample={sample} />;
}

const panel = 'rounded-[28px] border border-border/70 bg-card shadow-[0_1px_2px_rgb(0_0_0/.04),0_10px_30px_-18px_rgb(0_0_0/.16)]';

/* ---------------- First visit ---------------- */

function Landing({ onSample }: { onSample: () => void }) {
  return (
    <div className="rise">
      <section className="grid items-center gap-10 pt-4 md:grid-cols-[1.05fr_1fr] md:pt-10">
        <div>
          <Badge variant="outline" className="gap-1.5 bg-card px-3 py-1 text-[12px]"><span className="size-1.5 rounded-full bg-foreground" /> Free and open source</Badge>
          <h1 className="mt-5 font-display text-[46px] leading-[0.95] font-semibold tracking-[-0.05em] sm:text-[72px]">
            Learn faster.<br /><span className="text-muted-foreground/60">Forget less.</span>
          </h1>
          <p className="mt-5 max-w-[460px] text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">
            Drop in a PDF or your notes. Get a study guide, flashcards and a practice test, then review them on the schedule the research says works.
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <Button size="lg" onClick={openNewNotebook}><Plus /> Add a PDF</Button>
            <Button size="lg" variant="outline" onClick={onSample}>Try it with the guide <ArrowRight /></Button>
          </div>
          <p className="mt-4 text-[12.5px] text-muted-foreground">No account. Your files stay on your device.</p>
        </div>
        <Preview />
      </section>

      <section className="mt-20 sm:mt-28">
        <p className="text-[13px] font-medium text-muted-foreground">Why it works</p>
        <h2 className="mt-2 max-w-xl font-display text-[34px] leading-[1.02] font-semibold sm:text-[46px]">Built on what controlled studies show about memory.</h2>
        <div className="mt-8 grid gap-3 md:grid-cols-3 md:grid-rows-2">
          <div className="scan flex flex-col justify-between rounded-[28px] p-6 md:row-span-2 md:p-8">
            <BrainCircuit className="size-6" />
            <div className="mt-16">
              <p className="font-display text-[64px] leading-none font-semibold tracking-[-0.05em]">61%<span className="text-white/35"> vs 40%</span></p>
              <p className="mt-3 text-[17px] font-semibold">Recall before you review</p>
              <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-white/60">A week later, students who tested themselves remembered far more than those who reread four times. Every card asks for your answer first.</p>
            </div>
          </div>
          <Feature icon={CalendarClock} title="Gaps that grow" text="Right three times in the first session, then 1 day, 6 days and wider. A miss resets the gap.">
            <div className="mt-5 flex items-end gap-1.5">
              {[1, 6, 15, 38, 94].map((d, i) => (
                <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="w-full rounded-lg bg-foreground" style={{ height: 10 + i * 12, opacity: 0.25 + i * 0.18 }} />
                  <span className="text-[11px] text-muted-foreground tabular-nums">{d}d</span>
                </div>
              ))}
            </div>
          </Feature>
          <Feature icon={Target} title="Hard but winnable" text="Each session tracks your first try score against an 85% target.">
            <div className="mt-5 flex items-center gap-4"><Ring value={0.85} size={70} /><p className="text-[13px] leading-snug text-muted-foreground">Miss about one in six. Near perfect means it is too easy.</p></div>
          </Feature>
          <Feature icon={Shuffle} title="Mixed practice" text="Reviews mix notebooks and topics, so you learn to tell similar ideas apart." />
          <Feature icon={BookOpenText} title="Sources you can trust" text="Ask questions with cited passages, plus Wikipedia and research papers for every key idea." />
        </div>
      </section>

      <section className="mt-20 sm:mt-28">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['01', 'Add what you need to learn', 'PDFs, lecture notes or a Wikipedia article. Read on your device.'],
            ['02', 'Get a full study set', 'A study guide, flashcards and a practice test in one tap.'],
            ['03', 'Review a little each day', 'The app picks what is due. Most sessions take a few minutes.'],
          ].map(([n, t, d]) => (
            <div key={n} className={cn(panel, 'p-6')}>
              <span className="font-mono text-[12px] text-muted-foreground">{n}</span>
              <p className="mt-6 font-display text-[19px] font-semibold tracking-[-0.025em]">{t}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <Button size="lg" onClick={openNewNotebook}><Plus /> Start a notebook</Button>
          <Link href="/method" className="text-[14px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Read the 20 rules behind it</Link>
        </div>
      </section>
    </div>
  );
}

function Feature({ icon: Icon, title, text, children }: { icon: typeof Target; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className={cn(panel, 'flex flex-col p-6')}>
      <span className="grid size-10 place-items-center rounded-full bg-muted"><Icon className="size-[18px]" strokeWidth={1.8} /></span>
      <p className="mt-5 text-[16px] font-semibold tracking-[-0.015em]">{title}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

/** A static preview of the app, drawn with the app's own pieces. */
function Preview() {
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="dot-grid absolute -inset-6 -z-10 rounded-[40px] mask-fade-b" />
      <div className={cn(panel, 'p-6')}>
        <p className="text-[12px] text-muted-foreground">Today</p>
        <div className="mt-1 flex items-center justify-between gap-4">
          <div>
            <p className="font-display text-[34px] font-semibold tracking-[-0.04em]">16/20 <span className="text-[18px] text-muted-foreground">cards</span></p>
            <p className="mt-1 text-[13px] text-muted-foreground">Right on the first try: 84%</p>
            <span className="mt-4 inline-flex h-9 items-center rounded-full bg-foreground px-4 text-[13px] font-medium text-background">Review</span>
          </div>
          <div className="flex flex-col gap-3"><Ring value={0.8} size={62} /><Ring value={0.84} size={62} /></div>
        </div>
      </div>
      <div className={cn(panel, 'relative z-10 -mt-3 ml-6 -rotate-[1.5deg] p-6 sm:ml-10')}>
        <div className="flex items-center justify-between"><p className="text-[12px] text-muted-foreground">Flashcard</p><span className="flex gap-1">{[1, 1, 0].map((x, i) => <span key={i} className={cn('size-2 rounded-full', x ? 'bg-foreground' : 'bg-muted')} />)}</span></div>
        <p className="mt-3 text-[16px] leading-snug font-semibold">Splitting practice into sessions separated by time is called _____.</p>
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center text-[11.5px]">
          {['Missed', 'Hard', 'Good', 'Easy'].map((g) => <span key={g} className={cn('rounded-xl border py-2', g === 'Good' ? 'border-foreground font-semibold' : 'text-muted-foreground')}>{g}</span>)}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Returning ---------------- */

const ARCHIVE = '\u0000archive';

function Dashboard({ notebooks, cards }: { notebooks: Notebook[]; cards: CardT[] }) {
  const log = useLog() ?? [];
  const settings = useSettings();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'recent' | 'az' | 'due' | 'date'>('recent');
  const [group, setGroup] = useState('');
  const [practice, setPractice] = useState(false);
  const d = today();
  const due = cards.filter((c) => isDue(c, d)).length;
  const fresh = Math.min(cards.filter((c) => c.srs.state === 'new' && !c.suspended).length, newLeft(log, settings?.newPerDay ?? 20));
  const learned = cards.filter((c) => c.srs.state === 'review').length;
  const doneToday = log.filter((l) => l.firstTry && today(new Date(l.at)) === d).length;
  const week = log.filter((l) => l.firstTry && l.at > Date.now() - 7 * 86400000);
  const acc = week.length ? week.filter((l) => l.correct).length / week.length : 0;
  const fc = useMemo(() => forecast(cards, 7), [cards]);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const goal = doneToday + due + fresh;
  const live = notebooks.filter((n) => !n.archived);
  const subjects = [...new Set(live.map((n) => n.subject).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));
  const archived = notebooks.length - live.length;
  // A subject can lose its last notebook while it is picked. Fall back to all.
  const where = group === ARCHIVE ? (archived ? ARCHIVE : '') : subjects.includes(group) ? group : '';
  const dueIn = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards) if (isDue(c, d)) m.set(c.notebookId, (m.get(c.notebookId) ?? 0) + 1);
    return m;
  }, [cards, d]);
  const shown = notebooks
    .filter((n) => (where === ARCHIVE ? n.archived : !n.archived && (!where || n.subject === where)) && n.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)
      || (sort === 'az' ? a.title.localeCompare(b.title) : sort === 'due' ? (dueIn.get(b.id) ?? 0) - (dueIn.get(a.id) ?? 0) : sort === 'date' ? (a.examDate ?? '9').localeCompare(b.examDate ?? '9') : 0)
      || b.updatedAt - a.updatedAt);

  return (
    <div className="rise">
      <p className="text-[14px] text-muted-foreground">Welcome back</p>
      <h1 className="font-display text-[34px] leading-tight font-semibold tracking-[-0.045em] sm:text-[44px]">{hello}</h1>

      <label className="mt-5 flex h-12 items-center gap-2.5 rounded-full border border-border/70 bg-card px-5 shadow-[0_1px_2px_rgb(0_0_0/.04)] md:max-w-md">
        <Search className="size-4 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notebooks" className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
      </label>

      <div className="mt-5 grid gap-3 lg:grid-cols-[1.2fr_1fr]">
        <div className={cn(panel, 'flex items-center justify-between gap-5 p-6 sm:p-7')}>
          <div>
            <p className="text-[13px] text-muted-foreground">Today&apos;s goal</p>
            <p className="mt-1 font-display text-[38px] leading-none font-semibold tracking-[-0.045em] tabular-nums">{doneToday}/{Math.max(goal, doneToday)} <span className="text-[18px] text-muted-foreground">cards</span></p>
            <p className="mt-2.5 max-w-[240px] text-[13.5px] leading-snug text-muted-foreground">
              {due ? `${due} due now. Review them first, the steepest loss comes first.` : fresh ? `Nothing due. ${fresh} new card${fresh === 1 ? ' is' : 's are'} ready.` : 'All done for today. Come back tomorrow.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {due || fresh ? <Button asChild><Link href="/review">{due ? 'Start review' : 'Learn new cards'} <ArrowRight /></Link></Button> : null}
              {cards.length ? <Button variant="outline" onClick={() => setPractice(true)}><Dumbbell /> Practice</Button> : null}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center gap-1"><Ring value={week.length ? acc : 0} size={78} label={week.length ? undefined : '–'} /><span className="text-[11px] text-muted-foreground">Accuracy</span></div>
            <div className="flex flex-col items-center gap-1"><Ring value={cards.length ? learned / cards.length : 0} size={78} /><span className="text-[11px] text-muted-foreground">Learned</span></div>
          </div>
        </div>
        <Activity log={log} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat icon={Flame} label="Day streak" value={streak(log)} />
        <Stat icon={Target} label="Target" value={`${Math.round(TARGET_ACCURACY * 100)}%`} />
        <Stat icon={CalendarClock} label="Due this week" value={fc.reduce((a, b) => a + b, 0)} />
      </div>

      <div className="mt-10 mb-4 flex items-end justify-between">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.035em]">Your notebooks</h2>
        <div className="flex items-center gap-2">
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort notebooks" className={select}><option value="recent">Recent</option><option value="due">Most due</option><option value="date">Exam date</option><option value="az">A to Z</option></select>
          <Button variant="ghost" size="sm" className="max-sm:hidden" onClick={openNewNotebook}><Plus /> New</Button>
        </div>
      </div>
      {subjects.length || archived ? <Choice className="mb-4" label="Subject" value={where} onChange={setGroup} options={[['', 'All'], ...subjects.map((x) => [x, x] as const), ...(archived ? [[ARCHIVE, `Archived (${archived})`] as const] : [])]} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((n) => <NotebookCard key={n.id} nb={n} cards={cards.filter((c) => c.notebookId === n.id)} />)}
        {!q && where !== ARCHIVE ? (
          <button onClick={openNewNotebook} className="dot-grid flex min-h-[168px] flex-col items-center justify-center gap-2 rounded-[28px] border border-dashed border-line-2 text-muted-foreground transition hover:border-foreground/40 hover:text-foreground">
            <span className="grid size-11 place-items-center rounded-full bg-foreground text-background"><Plus className="size-5" /></span>
            <span className="text-[14px] font-medium">New notebook</span>
          </button>
        ) : null}
      </div>
      {q && !shown.length ? <p className="py-10 text-center text-[14px] text-muted-foreground">No notebook matches. Press Ctrl K to search inside cards, notes and sources.</p> : null}
      <Practice open={practice} onClose={() => setPractice(false)} cards={cards} />
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Flame; label: string; value: number | string }) {
  return (
    <div className={cn(panel, 'p-4 sm:p-5')}>
      <Icon className="size-4 text-muted-foreground" />
      <p className="mt-3 font-display text-[26px] leading-none font-semibold tracking-[-0.04em] tabular-nums sm:text-[30px]">{value}</p>
      <p className="mt-1.5 text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Reviews per day for the last 7 days, drawn as a smooth line like the reference chart. */
function Activity({ log }: { log: ReviewLog[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(); dt.setDate(dt.getDate() - (6 - i));
    const key = today(dt);
    return { label: dt.toLocaleDateString(undefined, { weekday: 'short' }), n: log.filter((l) => today(new Date(l.at)) === key).length };
  });
  const max = Math.max(4, ...days.map((x) => x.n));
  const W = 320, H = 132;
  const pts = days.map((x, i) => [12 + (i * (W - 24)) / 6, H - 14 - (x.n / max) * (H - 56)] as const);
  const path = pts.reduce((acc, [x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, '');
  const peak = days.reduce((b, x, i) => (x.n > days[b].n ? i : b), 6);
  const total = days.reduce((a, x) => a + x.n, 0);
  return (
    <div className={cn(panel, 'p-6 sm:p-7')}>
      <div className="flex items-center justify-between">
        <div><p className="text-[13px] text-muted-foreground">Activity</p><p className="font-display text-[20px] font-semibold tracking-[-0.03em]">{total} answers this week</p></div>
        <Badge variant="muted">7 days</Badge>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" aria-label="Answers per day this week">
        {pts.map(([x], i) => <line key={i} x1={x} x2={x} y1={8} y2={H - 14} stroke="var(--color-border)" />)}
        <path d={path} fill="none" stroke="var(--color-foreground)" strokeWidth={2.5} strokeLinecap="round" />
        {days[peak].n ? (
          <g>
            <circle cx={pts[peak][0]} cy={pts[peak][1]} r={5} fill="var(--color-foreground)" stroke="var(--color-card)" strokeWidth={2} />
            {(() => {
              const tx = Math.min(W - 24, Math.max(24, pts[peak][0]));
              const ty = pts[peak][1] - 34;
              return (
                <g transform={`translate(${tx},${ty})`}>
                  <rect x={-22} y={0} width={44} height={22} rx={8} fill="var(--color-foreground)" />
                  <text y={15} textAnchor="middle" fill="var(--color-background)" fontSize={11} fontWeight={600}>{days[peak].n}</text>
                </g>
              );
            })()}
          </g>
        ) : null}
      </svg>
      <div className="mt-1 flex justify-between px-1 text-[11px] text-muted-foreground">{days.map((x, i) => <span key={i}>{x.label}</span>)}</div>
    </div>
  );
}

function NotebookCard({ nb, cards }: { nb: Notebook; cards: CardT[] }) {
  const d = today();
  const due = cards.filter((c) => isDue(c, d)).length;
  const learned = cards.filter((c) => c.srs.state === 'review').length;
  const pages = nb.sources.reduce((a, s) => a + (s.pages ?? 0), 0);
  return (
    <Link href={`/n/${nb.id}`} className={cn(panel, 'group flex min-h-[168px] flex-col p-5 transition hover:-translate-y-0.5')}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2"><span className="grid size-10 place-items-center rounded-2xl bg-muted">{nb.archived ? <Archive className="size-[18px]" strokeWidth={1.8} /> : nb.pinned ? <Pin className="size-[18px]" strokeWidth={1.8} aria-label="Pinned" /> : <FileText className="size-[18px]" strokeWidth={1.8} />}</span>{nb.subject ? <Badge variant="muted">{nb.subject}</Badge> : null}</span>
        <Ring value={cards.length ? learned / cards.length : 0} size={48} stroke={5} />
      </div>
      <h3 className="mt-4 line-clamp-2 font-display text-[18px] leading-snug font-semibold tracking-[-0.025em]">{nb.title}</h3>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <p className="text-[12.5px] text-muted-foreground">{nb.archived ? 'Out of reviews' : <>{nb.sources.length} source{nb.sources.length === 1 ? '' : 's'}{pages ? ` · ${pages} pages` : ''} · {cards.length} card{cards.length === 1 ? '' : 's'}{nb.examDate && nb.examDate >= d ? ` · ${daysBetween(d, nb.examDate)}d to exam` : ''}</>}</p>
        {due ? <Badge>{due} due</Badge> : <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-foreground" />}
      </div>
    </Link>
  );
}
