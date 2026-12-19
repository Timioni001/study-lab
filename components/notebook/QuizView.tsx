'use client';
import { useState } from 'react';
import { clsx } from 'clsx';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import type { Notebook, QuizItem } from '@/lib/types';
import { generateQuiz, gradeAnswer } from '@/lib/ai';
import { addCards, saveNotebook } from '@/lib/store';
import { accuracyAdvice } from '@/lib/srs';
import { Button, Card, Empty, Eyebrow, Meter, Spinner } from '../ui';
import { toast } from '../Toast';

type Res = { correct: boolean; given: string; feedback?: string };

export function QuizView({ nb }: { nb: Notebook }) {
  const [busy, setBusy] = useState(false);
  const [i, setI] = useState(0);
  const [res, setRes] = useState<Record<string, Res>>({});
  const quiz = nb.quiz;

  async function make() {
    setBusy(true);
    const r = await generateQuiz(nb, 10);
    await saveNotebook({ ...nb, quiz: r.data });
    setI(0); setRes({}); setBusy(false);
    if (r.note) toast(r.note, 'warn');
  }

  if (!quiz?.items.length) {
    return (
      <Empty title="No practice test yet" text="A test that makes you recall beats rereading the same pages. Make one from your sources.">
        <Button onClick={make} disabled={busy || !nb.sources.length}>{busy ? <Spinner /> : <Sparkles className="size-4" />} Make a practice test</Button>
      </Empty>
    );
  }

  const done = Object.keys(res).length;
  if (i >= quiz.items.length) {
    const right = Object.values(res).filter((r) => r.correct).length;
    const acc = right / quiz.items.length;
    const advice = accuracyAdvice(acc, quiz.items.length);
    const missed = quiz.items.filter((q) => !res[q.id]?.correct);
    return (
      <Card className="mx-auto max-w-2xl p-6 text-center sm:p-10">
        <Eyebrow>Your score</Eyebrow>
        <p className="mt-2 font-display text-[64px] leading-none font-semibold tracking-[-0.05em] tabular-nums">{Math.round(acc * 100)}%</p>
        <p className="mt-1 text-[14px] text-mist">{right} of {quiz.items.length} right</p>
        <Meter className="mx-auto mt-5 max-w-sm" value={acc} target={0.85} />
        <p className="mx-auto mt-5 max-w-md text-[14.5px] leading-relaxed">{advice.text}</p>
        <p className="mx-auto mt-2 max-w-md text-[13px] text-fog">The real test is this one taken again in a few days. Judge what you know by that, not by how easy it feels now.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {missed.length ? <Button onClick={async () => {
            const n = await addCards(nb.id, missed.map((m) => ({ front: m.q.replace(/^Which term fits the gap\?\s*/, 'Fill the gap: '), back: m.kind === 'mcq' ? `${m.answer}. ${m.why}` : m.answer, type: 'qa' as const, topic: m.topic })));
            toast(n ? `Added ${n} cards for what you missed.` : 'Those are already in your cards.', 'ok');
          }}>Make cards from the {missed.length} you missed</Button> : null}
          <Button variant="line" onClick={() => { setI(0); setRes({}); }}>Take it again</Button>
          <Button variant="ghost" onClick={make} disabled={busy}>{busy ? <Spinner /> : <RefreshCw className="size-4" />} New test</Button>
        </div>
      </Card>
    );
  }

  const item = quiz.items[i];
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between text-[13px] text-mist">
        <span>Question {i + 1} of {quiz.items.length}</span>
        <span>{done ? `${Object.values(res).filter((r) => r.correct).length} right so far` : 'Answer before you look'}</span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${(i / quiz.items.length) * 100}%` }} /></div>
      <Question key={item.id} item={item} result={res[item.id]} onAnswer={(r) => setRes((x) => ({ ...x, [item.id]: r }))} onNext={() => setI(i + 1)} />
    </div>
  );
}

function Question({ item, result, onAnswer, onNext }: { item: QuizItem; result?: Res; onAnswer: (r: Res) => void; onNext: () => void }) {
  const [text, setText] = useState('');
  const [checking, setChecking] = useState(false);
  return (
    <Card className="soft-shadow p-6 sm:p-8">
      {item.topic && result ? <p className="mb-2 text-[12px] font-medium text-fog">{item.topic}</p> : null}
      <p className="text-[19px] leading-snug font-semibold tracking-[-0.02em]">{item.q}</p>
      {item.kind === 'mcq' && item.options ? (
        <div className="mt-5 grid gap-2">
          {item.options.map((o, k) => {
            const picked = result?.given === o;
            const right = o === item.answer;
            return (
              <button key={k} disabled={!!result} onClick={() => onAnswer({ correct: right, given: o })}
                className={clsx('flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] transition',
                  !result && 'border-line bg-surface hover:border-ink/40',
                  result && right && 'border-foreground bg-foreground text-white text-foreground',
                  result && picked && !right && 'border-foreground/15 bg-muted text-foreground',
                  result && !picked && !right && 'border-line text-fog')}>
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current/25 text-[12px] font-semibold">{result && right ? <Check className="size-3.5" /> : result && picked ? <X className="size-3.5" /> : String.fromCharCode(65 + k)}</span>
                {o}
              </button>
            );
          })}
        </div>
      ) : (
        <form className="mt-5" onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || result) return;
          setChecking(true);
          try {
            const v = await gradeAnswer(item.q, item.answer, text);
            onAnswer({ correct: v.verdict === 'correct', given: text, feedback: v.feedback ?? (v.verdict === 'partly' ? 'Close. Compare your words with the answer.' : undefined) });
          } catch {
            onAnswer({ correct: false, given: text, feedback: 'Could not check that one. Compare your words with the answer.' });
          } finally {
            setChecking(false);
          }
        }}>
          <input value={text} onChange={(e) => setText(e.target.value)} disabled={!!result} autoFocus placeholder="Type your answer" className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-[15px] outline-none focus:border-ink/40" />
          {!result ? <div className="mt-3 flex justify-between gap-2"><Button type="button" variant="ghost" onClick={() => onAnswer({ correct: false, given: '' })}>I do not know</Button><Button type="submit" disabled={!text.trim() || checking}>{checking ? <Spinner /> : null} Check</Button></div> : null}
        </form>
      )}
      {result ? (
        <div className="rise mt-5 rounded-2xl bg-surface-2 p-4">
          <p className={clsx('text-[14px] font-semibold', result.correct ? 'text-foreground' : 'text-foreground')}>{result.correct ? 'Right.' : item.kind === 'short' ? `The answer: ${item.answer}` : 'Not this time.'}</p>
          {result.feedback ? <p className="mt-1 text-[14px] text-mist">{result.feedback}</p> : null}
          {item.why ? <p className="mt-1.5 text-[14px] leading-relaxed text-ink/85">{item.why}</p> : null}
          <div className="mt-4 flex justify-end"><Button onClick={onNext}>Next</Button></div>
        </div>
      ) : null}
    </Card>
  );
}
