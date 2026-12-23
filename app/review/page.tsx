'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { ArrowLeft, Check, Flag, Moon, Pause, Pencil, Shuffle, Undo2 } from 'lucide-react';
import type { Card as CardT, Grade, Notebook } from '@/lib/types';
import { allCards, appendLog, getCards, getLog, getSettings, listNotebooks, removeLog, updateCard } from '@/lib/store';
import { accuracyAdvice, answer, daysBetween, TARGET_ACCURACY, today, FIRST_SESSION_CRITERION } from '@/lib/srs';
import { buildSession, isPractice, MODES, newLeft } from '@/lib/session';
import { EditCard } from '@/components/EditCard';
import { Practice } from '@/components/Practice';
import { gradeAnswer } from '@/lib/ai';
import { matchScore } from '@/lib/local';
import { toast } from '@/components/Toast';
import { Button, Card, Empty, Eyebrow, Meter, Spinner } from '@/components/ui';

export default function Page() {
  return <Suspense fallback={<div className="skeleton mx-auto h-[420px] max-w-2xl rounded-[32px]" />}><Fresh /></Suspense>;
}

/** Starting another session from this page changes only the address. The key gives it a clean start. */
function Fresh() {
  return <Review key={useSearchParams().toString()} />;
}

/** Longest time one card can add to your study time, so walking away does not count. */
const MAX_CARD_MS = 90_000;

const GRADES: { g: Grade; label: string; key: string; tone: string }[] = [
  { g: 0, label: 'Missed', key: '1', tone: 'text-foreground' },
  { g: 3, label: 'Hard', key: '2', tone: 'text-muted-foreground' },
  { g: 4, label: 'Good', key: '3', tone: 'text-ink' },
  { g: 5, label: 'Easy', key: '4', tone: 'text-foreground' },
];

function gapLabel(days: number) {
  if (days <= 0) return 'again now';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${(days / 365).toFixed(1)} yr`;
}

function Review() {
  const search = useSearchParams();
  const only = search.get('nb');
  const topic = search.get('topic') ?? undefined;
  const mode = MODES.find((m) => m === search.get('mode')) ?? 'due';
  const limit = Math.max(0, Math.floor(Number(search.get('n')) || 0)) || undefined;
  const practice = isPractice(mode);
  const [queue, setQueue] = useState<CardT[] | null>(null);
  const [books, setBooks] = useState<Record<string, Notebook>>({});
  const [total, setTotal] = useState(0);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [first, setFirst] = useState({ right: 0, n: 0 });
  const [done, setDone] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<'correct' | 'partly' | 'wrong' | null>(null);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<string>();
  const revealingRef = useRef(false);
  const gradingRef = useRef(false);
  const [retention, setRetention] = useState<number>();
  const [pool, setPool] = useState<CardT[]>([]);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);
  // What the screen looked like before the last answer.
  const [back, setBack] = useState<{ queue: CardT[]; card: CardT; first: typeof first; seen: Set<string>; done: number; at: number } | null>(null);
  const shownAt = useRef(0);

  useEffect(() => {
    (async () => {
      const [nbs, s, log] = await Promise.all([listNotebooks(), getSettings(), getLog()]);
      const cards = only ? await getCards(only) : await allCards();
      const q = buildSession(cards, { mode, topic, limit, newLeft: newLeft(log, s.newPerDay) });
      setBooks(Object.fromEntries(nbs.map((n) => [n.id, n]))); setPool(cards); setQueue(q); setTotal(q.length); setRetention(s.retention);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const card = queue?.[0];
  useEffect(() => { shownAt.current = Date.now(); }, [queue]);
  const reset = () => { setFlipped(false); setTyped(''); setVerdict(null); setFeedback(undefined); };

  async function reveal() {
    if (!card || flipped || revealingRef.current) return;
    revealingRef.current = true;
    setFlipped(true);
    try {
      if (!typed.trim()) return;
      const quick = matchScore(typed, card.back);
      if (quick >= 0.99) { setVerdict('correct'); return; }
      // Equivalent wording can still be correct, so non-exact answers go to the grader.
      setChecking(true);
      const v = await gradeAnswer(card.front, card.back, typed);
      setVerdict(v.verdict);
      setFeedback(v.feedback);
    } catch {
      setFeedback('Automatic checking is unavailable. Compare your response with the answer, then choose an honest rating.');
    } finally {
      setChecking(false);
      revealingRef.current = false;
    }
  }

  async function grade(g: Grade) {
    if (!card || !queue || checking || revealingRef.current || gradingRef.current) return;
    gradingRef.current = true;
    try {
      const nb = books[card.notebookId];
      const at = Date.now();
      // Practice leaves the schedule alone: a miss comes back this session, a right answer is done.
      const out = practice ? { srs: card.srs, again: g === 0, correct: g >= 3 } : answer(card.srs, g, { examDate: nb?.examDate, retention });
      const next = { ...card, srs: out.srs };
      if (!practice) await updateCard(next);
      const firstTry = !seen.has(card.id);
      // Saved at once, so closing the tab mid-session keeps the record.
      await appendLog([{ at, cardId: card.id, notebookId: card.notebookId, correct: out.correct, grade: g, firstTry: firstTry && !practice, state: card.srs.state, ms: Math.min(MAX_CARD_MS, at - shownAt.current), ...(practice ? { practice } : {}) }]);
      setBack({ queue, card, first, seen, done, at });
      if (firstTry) setFirst((f) => ({ right: f.right + (out.correct ? 1 : 0), n: f.n + 1 }));
      setSeen((s) => new Set(s).add(card.id));
      const rest = queue.slice(1);
      if (out.again) {
        // Bring it back after a few other cards, so the recall is real and not from short-term memory.
        rest.splice(Math.min(rest.length, out.correct ? 5 : 3), 0, next);
      } else setDone((d) => d + 1);
      setQueue(rest);
      reset();
    } finally {
      gradingRef.current = false;
    }
  }

  async function undo() {
    if (!back || checking || gradingRef.current) return;
    gradingRef.current = true;
    try {
      if (!practice) await updateCard(back.card);
      await removeLog(back.at, back.card.id);
      setQueue(back.queue); setFirst(back.first); setSeen(back.seen); setDone(back.done); setBack(null);
      reset();
    } finally { gradingRef.current = false; }
  }

  /** Changes the card on screen. The saved step back holds older copies, so it is dropped. */
  function replace(next: CardT) {
    setBack(null);
    setQueue((q) => q?.map((c) => (c.id === next.id ? next : c)) ?? null);
  }
  async function flag() {
    if (!card || gradingRef.current) return;
    const next = { ...card, flagged: !card.flagged || undefined };
    await updateCard(next); replace(next);
  }
  async function pause() {
    if (!card || checking || gradingRef.current) return;
    await updateCard({ ...card, suspended: true });
    setBack(null);
    setTotal((t) => t - 1);
    setQueue((q) => q?.filter((c) => c.id !== card.id) ?? null);
    reset();
    toast('Paused. Find it under Flashcards, status Paused.');
  }

  const previews = useMemo(() => {
    if (!card) return {} as Record<number, string>;
    const nb = books[card.notebookId];
    const o: Record<number, string> = {};
    for (const { g } of GRADES) {
      if (practice) { o[g] = g ? 'done' : 'again now'; continue; }
      const r = answer(card.srs, g, { examDate: nb?.examDate, retention });
      o[g] = r.again ? (r.correct ? `${r.srs.streak}/${FIRST_SESSION_CRITERION}` : 'again now') : gapLabel(daysBetween(today(), r.srs.due));
    }
    return o;
  }, [card, books, practice, retention]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (editing || picking || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[role=dialog]')) return;
      const el = e.target as HTMLElement;
      const inBox = el?.tagName === 'TEXTAREA';
      if (inBox && (e.key !== 'Enter' || e.isComposing)) return;
      const k = e.key.toLowerCase();
      if (!inBox && k === 'z') { e.preventDefault(); undo(); return; }
      if (!inBox && card && k === 'f') { e.preventDefault(); flag(); return; }
      if (!inBox && card && k === 'e') { e.preventDefault(); setEditing(true); return; }
      // Enter or Space on a focused button or link presses that, not the card.
      if ((k === 'enter' || k === ' ') && el?.closest?.('button:not(:disabled), a')) return;
      if (!card) return;
      if (checking || gradingRef.current) return;
      if (!flipped) {
        // Enter in the answer box, or Space anywhere else, flips the card.
        if ((e.key === 'Enter' && !e.shiftKey) || (e.key === ' ' && !inBox)) { e.preventDefault(); reveal(); }
        return;
      }
      const hit = GRADES.find((x) => x.key === e.key);
      if (hit) { e.preventDefault(); grade(hit.g); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); grade(verdict === 'wrong' ? 0 : verdict === 'partly' ? 3 : 4); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  if (!queue) return <div className="skeleton mx-auto h-[420px] max-w-2xl rounded-[32px]" />;

  if (!total && !queue.length && !first.n) {
    return (
      <div className="mx-auto max-w-2xl">
        <Empty title={mode === 'due' ? 'Nothing to review' : 'No cards for this practice'} text={mode === 'due' ? 'No cards are due and today\'s new cards are done. Waiting is part of the method: the gap is what makes the next recall count.' : 'None of your cards match that choice. Pick another kind of practice.'}>
          <Link href={only ? `/n/${only}` : '/'}><Button>{only ? 'Back to the notebook' : 'Back to library'}</Button></Link>
          {pool.length ? <Button variant="line" onClick={() => setPicking(true)}>Practice anyway</Button> : null}
        </Empty>
        <Practice open={picking} onClose={() => setPicking(false)} cards={pool} nb={only ?? undefined} />
      </div>
    );
  }

  if (!card) {
    const acc = first.n ? first.right / first.n : 0;
    const adv = accuracyAdvice(acc, first.n);
    return (
      <Card className="rise soft-shadow mx-auto max-w-2xl p-6 text-center sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-foreground text-background"><Check className="size-5" /></span>
        <h1 className="mt-4 text-[34px] font-semibold tracking-[-0.045em]">Session done</h1>
        <p className="mt-1 text-[14.5px] text-mist">{done} card{done === 1 ? '' : 's'} {practice ? 'practiced' : 'reviewed'}</p>
        <div className="mx-auto mt-6 max-w-sm text-left">
          <div className="flex justify-between text-[13px]"><span className="text-mist">Right on the first try</span><span className="font-semibold tabular-nums">{Math.round(acc * 100)}%</span></div>
          <Meter className="mt-2" value={acc} target={TARGET_ACCURACY} />
          <p className="mt-1 text-right text-[11.5px] text-fog">The mark is the 85% target</p>
        </div>
        <p className="mx-auto mt-4 max-w-md text-[14.5px] leading-relaxed">{adv.text}</p>
        <div className="mx-auto mt-6 flex max-w-md items-start gap-3 rounded-2xl bg-surface-2 p-4 text-left text-[13.5px] text-mist">
          <Moon className="mt-0.5 size-4 shrink-0" /> A night of sleep after practice helps it stick. {practice ? 'Practice did not move your review dates.' : 'Your next reviews are already scheduled.'}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><Link href={only ? `/n/${only}` : '/'}><Button>{only ? 'Back to the notebook' : 'Back to library'}</Button></Link><Link href="/progress"><Button variant="line">See progress</Button></Link>{back ? <Button variant="ghost" onClick={undo}><Undo2 className="size-4" /> Undo last answer</Button> : null}</div>
      </Card>
    );
  }

  const nb = books[card.notebookId];
  const progress = total ? done / total : 0;
  const learning = card.srs.state === 'new' || card.srs.state === 'learning';
  const acc = first.n ? first.right / first.n : 0;

  return (
    <div className="mx-auto max-w-2xl pb-24 sm:pb-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href={only ? `/n/${only}` : '/'} className="flex items-center gap-1.5 text-[13.5px] text-mist hover:text-ink"><ArrowLeft className="size-4" /> End</Link>
        <div className="flex items-center gap-3 text-[12.5px] text-mist">
          {practice ? <span>Practice</span> : null}
          {!only ? <span className="hidden items-center gap-1 sm:flex"><Shuffle className="size-3.5" /> Mixed</span> : null}
          <span className="tabular-nums">{first.n ? `${Math.round(acc * 100)}% first try` : 'Answer before you flip'}</span>
          <span className="tabular-nums">{queue.length} left</span>
        </div>
      </div>
      <div className="mb-5 h-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${progress * 100}%` }} /></div>

      <div className="flip min-w-0">
        <div className={clsx('flip-inner grid min-h-[280px] min-w-0 sm:min-h-[340px]', flipped && 'is-flipped')}>
          <Face className="flip-face [grid-area:1/1]" nb={nb} card={card} learning={learning} hidden={flipped}>
            <p className="min-w-0 break-words text-[21px] leading-snug font-semibold tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-[24px]">{card.front}</p>
          </Face>
          <Face className="flip-face flip-back [grid-area:1/1]" nb={nb} card={card} learning={learning} hidden={!flipped}>
            <p className="min-w-0 break-words text-[15px] leading-snug text-mist [overflow-wrap:anywhere]">{card.front}</p>
            <p className="mt-4 min-w-0 break-words text-[20px] leading-snug font-semibold tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-[22px]">{card.back}</p>
            {typed.trim() ? (
              <div className={clsx('mt-5 rounded-2xl px-4 py-3 text-[14px]', verdict === 'correct' ? 'bg-foreground text-background' : verdict === 'partly' ? 'bg-muted text-foreground' : verdict === 'wrong' ? 'bg-muted text-foreground' : 'bg-surface-2 text-mist')}>
                <span className="font-semibold">{checking ? 'Checking…' : verdict === 'correct' ? 'Matches.' : verdict === 'partly' ? 'Partly there.' : verdict === 'wrong' ? 'Not quite.' : 'You wrote:'}</span> {typed}
                {feedback && verdict !== 'correct' ? <span className="mt-1 block text-[13px] opacity-90">{feedback}</span> : null}
              </div>
            ) : null}
          </Face>
        </div>
      </div>

      {!flipped ? (
        <div className="mt-4 space-y-3">
          <textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={2} placeholder="Type your answer first (optional), then flip" className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none focus:border-ink/40" />
          <Button size="lg" className="w-full" onClick={reveal}>Show answer <kbd className="ml-1 rounded border border-white/25 px-1.5 font-mono text-[10px] opacity-70 max-sm:hidden">Space</kbd></Button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {GRADES.map((x) => {
            const suggested = (verdict === 'correct' && x.g === 4) || (verdict === 'partly' && x.g === 3) || (verdict === 'wrong' && x.g === 0);
            return (
              <button key={x.g} onClick={() => grade(x.g)} disabled={checking}
                className={clsx('flex min-h-[68px] min-w-0 flex-col items-center justify-center rounded-2xl border bg-surface px-1.5 py-3 transition active:scale-[.97] disabled:opacity-50', suggested ? 'border-ink shadow-[0_0_0_3px_rgba(11,11,12,.08)]' : 'border-line hover:border-ink/40')}>
                <span className={clsx('text-[14.5px] font-semibold', x.tone)}>{x.label}</span>
                <span className="mt-0.5 text-[11.5px] text-fog tabular-nums">{checking ? <Spinner className="size-3" /> : previews[x.g]}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-3 flex justify-center gap-1">
        <Button size="sm" variant="ghost" disabled={!back} onClick={undo} title="Undo last answer (Z)"><Undo2 className="size-3.5" /> Undo</Button>
        <Button size="sm" variant="ghost" onClick={flag} aria-pressed={!!card.flagged} title="Flag (F)"><Flag className={clsx('size-3.5', card.flagged && 'fill-current')} /> {card.flagged ? 'Flagged' : 'Flag'}</Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)} title="Edit (E)"><Pencil className="size-3.5" /> Edit</Button>
        <Button size="sm" variant="ghost" onClick={pause} title="Stop asking this card"><Pause className="size-3.5" /> Pause</Button>
      </div>
      <p className="mt-3 text-center text-[12px] text-fog max-sm:hidden">Keys: Space to flip, 1 to 4 to grade, Z to undo, F to flag, E to edit. {practice ? 'Practice does not move your review dates.' : 'Be honest: a miss now resets the gap and saves you later.'}</p>
      <EditCard notebookId={card.notebookId} open={editing} card={card} onClose={() => setEditing(false)} onSaved={replace} />
    </div>
  );
}

function Face({ children, className, nb, card, learning, hidden }: { children: React.ReactNode; className?: string; nb?: Notebook; card: CardT; learning: boolean; hidden?: boolean }) {
  // The face you cannot see is hidden from screen readers too, so the answer is not read out early.
  return (
    <Card className={clsx('soft-shadow flex min-w-0 flex-col p-5 sm:p-8', className)} aria-hidden={hidden || undefined}>
      <div className="mb-5 flex items-center justify-between gap-3">
        {/* The topic can give the answer away, so the front shows only the notebook. */}
        <Eyebrow className="truncate">{nb?.title ?? 'Card'}</Eyebrow>
        {learning ? (
          <span className="flex items-center gap-1" title={`Right ${card.srs.streak} of ${FIRST_SESSION_CRITERION} times this session`}>
            {Array.from({ length: FIRST_SESSION_CRITERION }, (_, i) => <span key={i} className={clsx('size-2 rounded-full', i < card.srs.streak ? 'bg-ink' : 'bg-surface-3')} />)}
          </span>
        ) : card.srs.state === 'relearning' ? <span className="text-[11.5px] font-medium text-foreground">Relearning</span> : null}
      </div>
      <div className="flex flex-1 flex-col justify-center">{children}</div>
    </Card>
  );
}
