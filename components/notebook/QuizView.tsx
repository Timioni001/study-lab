'use client';
import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Check, Sparkles, X } from 'lucide-react';
import type { Card as CardT, Notebook, Quiz, QuizItem, QuizKind } from '@/lib/types';
import { generateQuiz, gradeAnswer } from '@/lib/ai';
import { quizFromCards } from '@/lib/quiz';
import { duration } from '@/lib/stats';
import { addCards, addTest, uid, updateNotebook } from '@/lib/store';
import { accuracyAdvice } from '@/lib/srs';
import { useTests } from '../hooks';
import { Button, Card, Choice, Eyebrow, Meter, Pill, Spinner } from '../ui';
import { toast } from '../Toast';

type Res = { correct: boolean; given: string; feedback?: string };
type Answers = Record<string, Res>;
interface Run { quiz: Quiz; exam: boolean; startedAt: number; endsAt?: number }

/** Set up a test, take it, then see the result. The questions are saved, each result goes in the history. */
export function QuizView({ nb, cards }: { nb: Notebook; cards: CardT[] }) {
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<{ quiz: Quiz; res: Answers; ms: number; exam: boolean; timed: boolean } | null>(null);
  const start = (quiz: Quiz, exam: boolean, timed: boolean) => {
    setResult(null);
    setRun({ quiz, exam, startedAt: Date.now(), endsAt: timed ? Date.now() + quiz.items.length * 60_000 : undefined });
  };

  if (run) {
    return <Take run={run} onQuit={() => setRun(null)} onDone={async (res) => {
      const ms = Date.now() - run.startedAt, { quiz } = run;
      setRun(null); setResult({ quiz, res, ms, exam: run.exam, timed: !!run.endsAt });
      await addTest({ id: uid(), notebookId: nb.id, at: Date.now(), right: Object.values(res).filter((r) => r.correct).length, total: quiz.items.length, ms, exam: run.exam, from: quiz.from ?? 'sources' });
    }} />;
  }
  if (result) return <Result nb={nb} quiz={result.quiz} res={result.res} ms={result.ms} onAgain={() => start(result.quiz, result.exam, result.timed)} onNew={() => setResult(null)} />;
  return <Setup nb={nb} cards={cards} onStart={start} />;
}

function Setup({ nb, cards, onStart }: { nb: Notebook; cards: CardT[]; onStart: (q: Quiz, exam: boolean, timed: boolean) => void }) {
  const live = cards.filter((c) => !c.suspended).length;
  const [from, setFrom] = useState<'sources' | 'cards'>(nb.sources.length ? 'sources' : 'cards');
  const [n, setN] = useState(10);
  const [kind, setKind] = useState<QuizKind | 'mixed'>('mixed');
  const [exam, setExam] = useState<'learn' | 'exam'>('learn');
  const [timed, setTimed] = useState<'no' | 'yes'>('no');
  const [busy, setBusy] = useState(false);
  const saved = nb.quiz?.items.length ? nb.quiz : null;
  const can = from === 'cards' ? live > 0 : nb.sources.length > 0;

  async function make() {
    setBusy(true);
    try {
      const only = kind === 'mixed' ? undefined : kind;
      let quiz: Quiz, note: string | undefined;
      if (from === 'cards') quiz = quizFromCards(cards, n, only);
      else { const r = await generateQuiz(nb, n, only); quiz = r.data; note = r.note; }
      if (note) toast(note, 'warn');
      if (!quiz.items.length) { toast('No questions could be made from that. Add a longer source, or test from your cards.', 'warn'); return; }
      if (quiz.items.length < n) toast(`There was enough material for ${quiz.items.length} question${quiz.items.length === 1 ? '' : 's'}.`);
      await updateNotebook(nb.id, { quiz });
      onStart(quiz, exam === 'exam', timed === 'yes');
    } finally { setBusy(false); }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card className="p-6 sm:p-8">
        <h2 className="text-[24px] font-semibold tracking-[-0.035em]">New practice test</h2>
        <div className="mt-5 space-y-5">
          <Row label="Questions from"><Choice label="Questions from" value={from} onChange={setFrom} options={[['sources', 'Your sources'], ['cards', `Your cards (${live})`]]} /></Row>
          <Row label="How many"><Choice label="How many" value={n} onChange={setN} options={[[5, '5'], [10, '10'], [20, '20']]} /></Row>
          <Row label="Type"><Choice label="Type" value={kind} onChange={setKind} options={[['mixed', 'Mixed'], ['mcq', 'Multiple choice'], ['short', 'Written']]} /></Row>
          <Row label="Answers"><Choice label="Answers" value={exam} onChange={setExam} options={[['learn', 'After each question'], ['exam', 'At the end, like an exam']]} /></Row>
          <Row label="Time"><Choice label="Time" value={timed} onChange={setTimed} options={[['no', 'No limit'], ['yes', '1 minute a question']]} /></Row>
        </div>
        <Button size="lg" className="mt-7" onClick={make} disabled={busy || !can}>{busy ? <Spinner /> : <Sparkles className="size-4" />} {busy ? 'Writing your test' : 'Start test'}</Button>
        {!can ? <p className="mt-3 text-[13px] text-muted-foreground">{from === 'cards' ? 'There are no cards in this notebook yet.' : 'Add a source first, or test from your cards.'}</p> : null}
      </Card>
      <div className="space-y-4">
        {saved ? (
          <Card className="p-6">
            <Eyebrow>Ready to take</Eyebrow>
            <p className="mt-1.5 text-[15px]">{saved.items.length} questions from your {saved.from === 'cards' ? 'cards' : 'sources'}, made {new Date(saved.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}.</p>
            <Button className="mt-4" variant="line" disabled={busy} onClick={() => onStart(saved, exam === 'exam', timed === 'yes')}>Take this one</Button>
          </Card>
        ) : null}
        <History nb={nb} />
      </div>
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><p className="mb-2 text-[13px] text-muted-foreground" aria-hidden>{label}</p>{children}</div>;

function History({ nb }: { nb: Notebook }) {
  const list = (useTests() ?? []).filter((t) => t.notebookId === nb.id).reverse();
  return (
    <Card className="p-6">
      <Eyebrow>Past tests</Eyebrow>
      {list.length ? (
        <ul className="mt-3 max-h-[320px] space-y-3.5 overflow-y-auto">
          {list.slice(0, 30).map((t) => (
            <li key={t.id} className="text-[13.5px]">
              <div className="flex items-baseline justify-between gap-3"><span>{new Date(t.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="font-semibold tabular-nums">{Math.round((t.right / t.total) * 100)}%</span></div>
              <Meter className="mt-1.5" value={t.right / t.total} />
              <p className="mt-1 text-[12px] text-muted-foreground">{t.right} of {t.total}{t.exam ? ', exam' : ''}, {t.ms < 60000 ? 'under a minute' : duration(t.ms)}, from {t.from}</p>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">Results show up here. A test taken again days later is the best sign of what you know.</p>}
    </Card>
  );
}

function Take({ run, onDone, onQuit }: { run: Run; onDone: (r: Answers) => void; onQuit: () => void }) {
  const { items } = run.quiz;
  const [i, setI] = useState(0);
  const [res, setRes] = useState<Answers>({});
  const [now, setNow] = useState(run.startedAt);
  const latest = useRef<Answers>({});
  const over = useRef(false);
  const finish = () => {
    if (over.current) return;
    over.current = true;
    // Questions not reached count as missed.
    onDone(Object.fromEntries(items.map((q) => [q.id, latest.current[q.id] ?? { correct: false, given: '' }])));
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (!run.endsAt) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= run.endsAt!) { clearInterval(id); toast('Time is up.'); finishRef.current(); }
    }, 500);
    return () => clearInterval(id);
  }, [run.endsAt]);

  const item = items[i];
  const save = (r: Res) => { if (over.current) return; latest.current = { ...latest.current, [item.id]: r }; setRes(latest.current); };
  const next = () => (i + 1 >= items.length ? finish() : setI(i + 1));
  const left = run.endsAt ? Math.max(0, Math.ceil((run.endsAt - now) / 1000)) : null;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between gap-3 text-[13px] text-mist">
        <span>Question {i + 1} of {items.length}</span>
        <span className="flex items-center gap-3">
          {left !== null ? <span className={clsx('tabular-nums', left < 60 && 'font-semibold text-ink')} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span> : null}
          {!run.exam && Object.keys(res).length ? <span>{Object.values(res).filter((r) => r.correct).length} right</span> : null}
          <button className="hover:text-ink hover:underline" onClick={() => { if (!Object.keys(res).length || confirm('Leave this test? It will not be saved.')) onQuit(); }}>Leave</button>
        </span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${(i / items.length) * 100}%` }} /></div>
      <Question key={item.id} item={item} exam={run.exam} last={i + 1 >= items.length} result={res[item.id]} onAnswer={save} onNext={next} />
    </div>
  );
}

function Question({ item, exam, last, result, onAnswer, onNext }: { item: QuizItem; exam: boolean; last: boolean; result?: Res; onAnswer: (r: Res) => void; onNext: () => void }) {
  const [text, setText] = useState('');
  const [checking, setChecking] = useState(false);
  const shown = exam ? undefined : result;
  const nextLabel = last ? 'See your score' : 'Next';
  const answer = (r: Res) => { onAnswer(r); if (exam && item.kind === 'short') onNext(); };
  return (
    <Card className="soft-shadow p-6 sm:p-8">
      {item.topic && shown ? <p className="mb-2 text-[12px] font-medium text-fog">{item.topic}</p> : null}
      <p className="text-[19px] leading-snug font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{item.q}</p>
      {item.kind === 'mcq' && item.options ? (
        <>
          <div className="mt-5 grid gap-2">
            {item.options.map((o, k) => {
              const picked = result?.given === o;
              const right = o === item.answer;
              return (
                <button key={k} disabled={!!shown} aria-pressed={picked} onClick={() => onAnswer({ correct: right, given: o })}
                  className={clsx('flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] transition',
                    !shown && (picked ? 'border-ink ring-1 ring-ink' : 'border-line bg-surface hover:border-ink/40'),
                    shown && right && 'border-foreground bg-foreground text-background',
                    shown && picked && !right && 'border-foreground/15 bg-muted text-foreground',
                    shown && !picked && !right && 'border-line text-fog')}>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current/25 text-[12px] font-semibold">{shown && right ? <Check className="size-3.5" /> : shown && picked ? <X className="size-3.5" /> : String.fromCharCode(65 + k)}</span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{o}</span>
                </button>
              );
            })}
          </div>
          {exam ? <div className="mt-5 flex justify-end"><Button variant={result ? 'ink' : 'ghost'} onClick={onNext}>{result ? nextLabel : 'Skip'}</Button></div> : null}
        </>
      ) : (
        <form className="mt-5" onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || shown || checking) return;
          setChecking(true);
          try {
            const v = await gradeAnswer(item.q, item.answer, text);
            answer({ correct: v.verdict === 'correct', given: text, feedback: v.feedback ?? (v.verdict === 'partly' ? 'Close. Compare your words with the answer.' : undefined) });
          } catch {
            answer({ correct: false, given: text, feedback: 'Could not check that one. Compare your words with the answer.' });
          } finally {
            setChecking(false);
          }
        }}>
          <input value={text} onChange={(e) => setText(e.target.value)} disabled={!!shown || checking} autoFocus aria-label="Your answer" placeholder="Type your answer" className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-[15px] outline-none focus:border-ink/40" />
          {!shown ? <div className="mt-3 flex justify-between gap-2"><Button type="button" variant="ghost" disabled={checking} onClick={() => answer({ correct: false, given: '' })}>I do not know</Button><Button type="submit" disabled={!text.trim() || checking}>{checking ? <Spinner /> : null} {exam ? nextLabel : 'Check'}</Button></div> : null}
        </form>
      )}
      {shown ? (
        <div className="rise mt-5 rounded-2xl bg-surface-2 p-4">
          <p className="text-[14px] font-semibold" role="status">{shown.correct ? 'Right.' : item.kind === 'short' ? `The answer: ${item.answer}` : 'Not this time.'}</p>
          {shown.feedback ? <p className="mt-1 text-[14px] text-mist">{shown.feedback}</p> : null}
          {item.why ? <p className="mt-1.5 text-[14px] leading-relaxed text-ink/85">{item.why}</p> : null}
          <div className="mt-4 flex justify-end"><Button onClick={onNext}>{nextLabel}</Button></div>
        </div>
      ) : null}
    </Card>
  );
}

function Result({ nb, quiz, res, ms, onAgain, onNew }: { nb: Notebook; quiz: Quiz; res: Answers; ms: number; onAgain: () => void; onNew: () => void }) {
  const right = Object.values(res).filter((r) => r.correct).length;
  const acc = right / quiz.items.length;
  const missed = quiz.items.filter((q) => !res[q.id]?.correct);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-6 text-center sm:p-10">
        <Eyebrow>Your score</Eyebrow>
        <p className="mt-2 font-display text-[64px] leading-none font-semibold tracking-[-0.05em]">{Math.round(acc * 100)}%</p>
        <p className="mt-1 text-[14px] text-mist">{right} of {quiz.items.length} right in {ms < 60000 ? 'under a minute' : duration(ms)}</p>
        <Meter className="mx-auto mt-5 max-w-sm" value={acc} target={0.85} />
        <p className="mx-auto mt-5 max-w-md text-[14.5px] leading-relaxed">{accuracyAdvice(acc, quiz.items.length).text}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {missed.length && quiz.from !== 'cards' ? <Button onClick={async () => {
            const n = await addCards(nb.id, missed.map((m) => ({ front: m.q.replace(/^Which term fits the gap\?\s*/, 'Fill the gap: '), back: m.kind === 'mcq' && m.why ? `${m.answer}. ${m.why}` : m.answer, type: 'qa' as const, topic: m.topic })));
            toast(n ? `Added ${n} card${n === 1 ? '' : 's'} for what you missed.` : 'Those are already in your cards.', 'ok');
          }}>Make cards from the {missed.length} you missed</Button> : null}
          <Button variant="line" onClick={onAgain}>Take it again</Button>
          <Button variant="ghost" onClick={onNew}>New test</Button>
        </div>
      </Card>
      <Card className="divide-y divide-line px-6 py-2">
        {quiz.items.map((q) => {
          const r = res[q.id];
          return (
            <div key={q.id} className="py-4">
              <div className="flex items-start justify-between gap-4"><p className="min-w-0 text-[14.5px] leading-snug font-medium [overflow-wrap:anywhere]">{q.q}</p><Pill tone={r?.correct ? 'accent' : 'plain'}>{r?.correct ? 'Right' : 'Missed'}</Pill></div>
              {!r?.correct ? <p className="mt-1.5 text-[13.5px] text-mist">You: {r?.given || 'no answer'}</p> : null}
              <p className="mt-1 text-[13.5px]">Answer: {q.answer}</p>
              {q.why ? <p className="mt-1 text-[13px] leading-relaxed text-mist">{q.why}</p> : null}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
