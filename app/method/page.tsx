import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui';

export const metadata: Metadata = { title: 'The method', description: 'The 20 rules from "How to learn any skill faster and forget less" and how Study Lab uses each one.' };

const RULES: { t: string; r: string; app?: string }[] = [
  { t: 'Measure the loss', r: 'Review new material within a day. The steepest loss comes first.', app: 'New cards come back the next day.' },
  { t: 'Rank the methods', r: 'Put most of your hours into testing yourself and spacing your practice.', app: 'Everything you make ends up in a test or a spaced review.' },
  { t: 'Test, do not reread', r: 'Recall before you review. Close the book, write what you know, then check it.', app: 'Cards ask for your answer first. Blank page recall checks what you wrote.' },
  { t: 'Fluency is a false signal', r: 'Judge what you know by a test taken days later, never by how easy the material feels.', app: 'Scores come from first tries, not from how a session felt.' },
  { t: 'Spread the same hours', r: 'Spread the hours you have before you add more. Two short sessions beat one long one.', app: 'Short daily sessions with a cap on new cards.' },
  { t: 'Set the gap from the deadline', r: 'Choose the gap from the date you need the skill. When unsure, make it longer.', app: 'Set an exam date and gaps stay under a third of the time left.' },
  { t: 'Let the gaps grow', r: 'Widen the gap after each correct answer and reset it after a miss.', app: 'FSRS sets each gap from how well you know the card and the retention you pick in Settings. The first gap is 1 day, and a miss starts again at 1 day.' },
  { t: 'Relearn to a criterion', r: 'Get each item right three times in the first session, then once in each later session.', app: 'New cards stay in the session until you get them right 3 times.' },
  { t: 'Mix similar problems', r: 'Learn each problem type first. Then mix the types that are easy to confuse.', app: 'Reviews mix notebooks and topics. Study guides list the pairs easy to confuse.' },
  { t: 'Aim for about 85% correct', r: 'Aim to miss about one item in six. Near-perfect scores mean the work is too easy.', app: 'Every session shows your first try score against the 85% mark.' },
  { t: 'Generate before you look', r: 'Try to answer before you look. A wrong guess followed by the right answer still helps.', app: 'Why questions stay hidden until you say you have an answer.' },
  { t: 'Ask why', r: 'After each fact or step, ask why it is true. If you cannot answer, that is the gap to study.', app: 'Every study guide and card set includes why questions.' },
  { t: 'Study examples, then drop them', r: 'Start with worked examples. Remove steps one at a time until you can solve it alone.' },
  { t: 'Practice the weak part', r: 'Count drills on named weaknesses, not hours.', app: 'Missed quiz questions and missed recall points become cards.' },
  { t: 'Use feedback with care', r: 'Ask what to change in the work, not how good you are. Then check that your results improve.', app: 'Feedback points at the answer, never at you.' },
  { t: 'Expect gains to slow', r: 'Judge progress over ten times more practice, not over the last session. A flat week is normal.' },
  { t: 'Sleep on it', r: 'Practice before a full night of sleep. Do not trade sleep for extra hours of study.' },
  { t: 'Do not count on transfer', r: 'Practice the exact skill you need, in conditions close to the ones where you will use it.' },
  { t: 'Forget learning styles', r: 'Match the method to the material, not to a self-reported style.' },
  { t: 'The whole method', r: 'Recall it, space it, mix it, and judge it by a test taken days later.' },
];

export default function Method() {
  return (
    <div className="rise">
      <section className="rounded-[32px] bg-surface-2 px-5 py-12 text-center sm:px-10 sm:py-16">
        <p className="text-[11px] font-medium tracking-[0.16em] text-fog uppercase">The method</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-[40px] leading-[1] font-semibold tracking-[-0.05em] sm:text-[64px]">
          How to learn any skill <span className="text-muted-foreground/60">faster</span> and forget less
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-mist">
          Study Lab is built on a guide by <a className="text-ink underline decoration-line-2 underline-offset-4" href="https://x.com/0x_TIMii" target="_blank" rel="noreferrer">@0x_TIMii</a> that sets out what controlled studies show about learning. These are its 20 rules and how the app puts each one to work.
        </p>
        <div className="mt-7 flex justify-center gap-2"><Link href="/"><Button size="lg">Start a notebook</Button></Link></div>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {RULES.map((x, i) => (
          <article key={x.t} className={i === RULES.length - 1 ? 'flex flex-col rounded-[24px] bg-ink p-6 text-background sm:col-span-2 lg:col-span-1' : 'flex flex-col rounded-[24px] border border-line bg-surface p-6'}>
            <p className="font-mono text-[13px] text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</p>
            <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.025em]">{x.t}</h2>
            <p className={i === RULES.length - 1 ? 'mt-2 font-display text-[19px] leading-snug font-semibold tracking-[-0.02em]' : 'mt-2 font-display text-[17px] leading-snug font-medium tracking-[-0.015em]'}>{x.r}</p>
            {x.app ? <div className="mt-auto pt-4"><p className="border-t border-dashed border-line pt-3 text-[13px] leading-snug text-mist">{x.app}</p></div> : null}
          </article>
        ))}
      </div>

      <section className="mt-10 rounded-[24px] border border-line bg-surface p-6 sm:p-8">
        <h2 className="text-[20px] font-semibold tracking-[-0.03em]">Main sources</h2>
        <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-mist">
          Ebbinghaus (1885); Karpicke, Butler &amp; Roediger (2009); Dunlosky et al. (2013); Roediger &amp; Karpicke (2006); Adesope, Trevisan &amp; Sundararajan (2017); Rowland (2014); Kornell &amp; Bjork (2008); Cepeda et al. (2006, 2008); Rohrer &amp; Taylor (2007); Wozniak, SM-2; Ye et al., FSRS (2022); Karpicke &amp; Roediger (2007); Rawson &amp; Dunlosky (2011); Rawson, Dunlosky &amp; Sciartelli (2013); Brunmair &amp; Richter (2019); Bjork (1994); Wilson et al. (2019); Bertsch et al. (2007); Richland, Kornell &amp; Kao (2009); Sweller &amp; Cooper (1985); Kalyuga et al. (2003); Ericsson, Krampe &amp; Tesch-Römer (1993); Macnamara, Hambrick &amp; Oswald (2014); Kluger &amp; DeNisi (1996); Heathcote, Brown &amp; Mewhort (2000); Walker et al. (2002); Rickard et al. (2008); Diekelmann &amp; Born (2010); Sala &amp; Gobet (2017); Pashler et al. (2008).
        </p>
      </section>
    </div>
  );
}
