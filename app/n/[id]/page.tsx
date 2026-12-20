'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowRight, Check, MoreHorizontal, Trash2 } from 'lucide-react';
import { useCards, useNotebook } from '@/components/hooks';
import { Button, Empty, Pill, Ring, Spinner } from '@/components/ui';
import { toast } from '@/components/Toast';
import { GuideView } from '@/components/notebook/GuideView';
import { CardsView } from '@/components/notebook/CardsView';
import { QuizView } from '@/components/notebook/QuizView';
import { RecallView } from '@/components/notebook/RecallView';
import { AskView } from '@/components/notebook/AskView';
import { RefsView } from '@/components/notebook/RefsView';
import { SourcesView } from '@/components/notebook/SourcesView';
import { buildStudySet, type Step } from '@/lib/build';
import { deleteNotebook, saveNotebook } from '@/lib/store';
import { isDue, today } from '@/lib/srs';

const TABS = [
  { id: 'guide', label: 'Study guide' },
  { id: 'cards', label: 'Flashcards' },
  { id: 'quiz', label: 'Practice test' },
  { id: 'recall', label: 'Blank page' },
  { id: 'ask', label: 'Ask' },
  { id: 'refs', label: 'References' },
  { id: 'sources', label: 'Sources' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function Page() {
  return <Suspense fallback={<div className="skeleton h-64 rounded-[32px]" />}><NotebookPage /></Suspense>;
}

function NotebookPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const nb = useNotebook(id);
  const cards = useCards(id) ?? [];
  const [tab, setTabState] = useState<TabId>(() => (search.get('tab') === 'cards' ? 'cards' : 'guide'));
  const tabsTop = useRef<HTMLDivElement>(null);
  // When the tab bar is stuck to the top, a new tab would open part way down. Bring its top into view.
  const setTab = (t: TabId) => {
    setTabState(t);
    const el = tabsTop.current;
    if (el && el.getBoundingClientRect().top < 0) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76 });
  };
  const [step, setStep] = useState<Step | null>(null);
  const [menu, setMenu] = useState(false);
  const started = useRef(false);

  async function build() {
    if (started.current) return;
    started.current = true;
    await buildStudySet(id, (s, note) => {
      if (s === 'done') { setStep(null); toast(note ?? 'Your study set is ready. Start with the flashcards.', note ? 'warn' : 'ok'); }
      else setStep(s);
    });
    started.current = false;
  }

  useEffect(() => {
    if (nb && search.get('build') === '1' && !nb.guide && !started.current) {
      router.replace(`/n/${id}`);
      build();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nb, search]);

  if (nb === undefined) return <div className="skeleton h-64 rounded-[32px]" />;
  if (nb === null) return <Empty title="Notebook not found" text="It may have been deleted, or it was made in another browser."><Link href="/"><Button>Back to library</Button></Link></Empty>;

  const due = cards.filter((c) => isDue(c, today())).length;
  const fresh = cards.filter((c) => c.srs.state === 'new').length;
  const learned = cards.filter((c) => c.srs.state === 'review').length;

  return (
    <div className="rise">
      <div className="mb-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-1.5 text-[13.5px] text-mist hover:text-ink"><ArrowLeft className="size-4" /> Library</Link>
        <div className="relative">
          <Button variant="ghost" size="sm" onClick={() => setMenu((m) => !m)} aria-label="More"><MoreHorizontal className="size-4" /></Button>
          {menu ? (
            <div className="absolute right-0 z-20 mt-1 w-48 rounded-2xl border border-line bg-surface p-1 shadow-[0_18px_40px_-20px_rgba(11,11,12,.35)]">
              <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13.5px] text-foreground hover:bg-muted"
                onClick={async () => { if (confirm(`Delete "${nb.title}" and its ${cards.length} card${cards.length === 1 ? '' : 's'}? This cannot be undone.`)) { await deleteNotebook(nb.id); router.push('/'); } }}>
                <Trash2 className="size-4" /> Delete notebook
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <header className="relative overflow-hidden rounded-[32px] border border-border/70 bg-card px-5 py-6 shadow-[0_1px_2px_rgb(0_0_0/.04),0_14px_40px_-24px_rgb(0_0_0/.22)] sm:px-9 sm:py-9">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill>{nb.sources.length} source{nb.sources.length === 1 ? '' : 's'}</Pill>
              <Pill>{cards.length} card{cards.length === 1 ? '' : 's'}</Pill>
              {nb.guide ? <Pill tone={nb.guide.engine === 'ai' ? 'accent' : 'plain'}>{nb.guide.engine === 'ai' ? 'AI study set' : 'Built-in generator'}</Pill> : null}
            </div>
            <textarea
              rows={1}
              defaultValue={nb.title}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
              onBlur={(e) => e.target.value.trim() && e.target.value !== nb.title && saveNotebook({ ...nb, title: e.target.value.replace(/\s+/g, ' ').trim() })}
              className="mt-3 w-full resize-none overflow-hidden bg-transparent font-display text-[30px] leading-[1.04] font-semibold tracking-[-0.045em] outline-none [field-sizing:content] sm:text-[46px]"
              aria-label="Notebook title"
            />
          </div>
          <div className="flex flex-col items-center gap-1"><Ring value={cards.length ? learned / cards.length : 0} size={72} /><span className="text-[11px] text-muted-foreground">Learned</span></div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button size="lg" disabled={!cards.length} onClick={() => router.push(`/review?nb=${nb.id}`)}>{due ? `Review ${due} due` : fresh ? `Learn ${Math.min(fresh, 20)} new cards` : 'Review'} <ArrowRight className="size-4" /></Button>
          <Button size="lg" variant="line" onClick={() => setTab('recall')}>Blank page recall</Button>
          <label className="flex h-12 items-center gap-2 rounded-full border border-border bg-muted/60 px-4 text-[13.5px] text-muted-foreground" title="Gaps stay under about a third of the time left, so the last review lands before your date.">
            Need it by
            <input type="date" value={nb.examDate ?? ''} min={today()} onChange={(e) => saveNotebook({ ...nb, examDate: e.target.value || undefined })} className="bg-transparent text-foreground outline-none" />
          </label>
        </div>
      </header>

      {step ? <BuildProgress step={step} /> : null}

      <div ref={tabsTop} aria-hidden />
      <div className="no-scrollbar sticky top-[72px] z-30 -mx-4 mt-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-full border border-border/70 bg-card/85 p-1 shadow-[0_8px_24px_-16px_rgb(0_0_0/.3)] backdrop-blur-xl">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={clsx('rounded-full px-3.5 py-2 text-[13.5px] whitespace-nowrap transition', tab === t.id ? 'bg-foreground text-white' : 'text-muted-foreground hover:text-foreground')}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === 'guide' && <GuideView nb={nb} building={!!step} onBuild={build} />}
        {tab === 'cards' && <CardsView nb={nb} cards={cards} />}
        {tab === 'quiz' && <QuizView nb={nb} />}
        {tab === 'recall' && <RecallView nb={nb} />}
        {tab === 'ask' && <AskView nb={nb} />}
        {tab === 'refs' && <RefsView nb={nb} />}
        {tab === 'sources' && <SourcesView nb={nb} />}
      </div>
    </div>
  );
}

function BuildProgress({ step }: { step: Step }) {
  const steps: { id: Step; label: string }[] = [{ id: 'guide', label: 'Study guide' }, { id: 'cards', label: 'Flashcards' }, { id: 'quiz', label: 'Practice test' }];
  const at = steps.findIndex((s) => s.id === step);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[20px] border border-line bg-surface px-5 py-4 text-[14px]">
      <span className="font-medium">Building your study set</span>
      {steps.map((s, i) => (
        <span key={s.id} className={clsx('flex items-center gap-2', i > at ? 'text-fog' : 'text-ink')}>
          {i < at ? <Check className="size-4 text-foreground" /> : i === at ? <Spinner /> : <span className="size-4 rounded-full border border-line-2" />} {s.label}
        </span>
      ))}
    </div>
  );
}
