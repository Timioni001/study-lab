'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Check, Download, Dumbbell, FileDown, FolderOpen, MoreHorizontal, Pin, PinOff, Trash2 } from 'lucide-react';
import { useCards, useLog, useNotebook, useNotebooks, useSettings } from '@/components/hooks';
import { Button, Empty, field, Pill, Ring, Sheet, Spinner } from '@/components/ui';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Practice } from '@/components/Practice';
import { NotesView } from '@/components/notebook/NotesView';
import { toast } from '@/components/Toast';
import { GuideView } from '@/components/notebook/GuideView';
import { CardsView } from '@/components/notebook/CardsView';
import { QuizView } from '@/components/notebook/QuizView';
import { RecallView } from '@/components/notebook/RecallView';
import { AskView } from '@/components/notebook/AskView';
import { RefsView } from '@/components/notebook/RefsView';
import { SourcesView } from '@/components/notebook/SourcesView';
import { buildStudySet, type Step } from '@/lib/build';
import { deleteNotebook, exportAll, updateNotebook } from '@/lib/store';
import { download, fileName } from '@/lib/download';
import { guideMarkdown } from '@/lib/guide-md';
import { newLeft } from '@/lib/session';
import { isDue, today } from '@/lib/srs';

const TABS = [
  { id: 'guide', label: 'Study guide' },
  { id: 'cards', label: 'Flashcards' },
  { id: 'notes', label: 'Notes' },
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
  const log = useLog(), settings = useSettings();
  const subjects = [...new Set((useNotebooks() ?? []).map((n) => n.subject).filter((x): x is string => !!x))];
  // The tab lives in the address, so search results, the back button and reloads land in the right place.
  const tab = TABS.find((t) => t.id === search.get('tab'))?.id ?? 'guide';
  const tabsTop = useRef<HTMLDivElement>(null);
  // When the tab bar is stuck to the top, a new tab would open part way down. Bring its top into view.
  const setTab = (t: TabId) => {
    window.history.replaceState(null, '', t === 'guide' ? `/n/${id}` : `/n/${id}?tab=${t}`);
    const el = tabsTop.current;
    if (el && el.getBoundingClientRect().top < 0) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76 });
  };
  const [step, setStep] = useState<Step | null>(null);
  const [practice, setPractice] = useState(false);
  const [subject, setSubject] = useState(false);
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
  const fresh = cards.filter((c) => c.srs.state === 'new' && !c.suspended).length;
  const allowed = Math.min(fresh, newLeft(log ?? [], settings?.newPerDay ?? 20));
  const learned = cards.filter((c) => c.srs.state === 'review').length;

  return (
    <div className="rise">
      <div className="mb-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-1.5 text-[13.5px] text-mist hover:text-ink"><ArrowLeft className="size-4" /> Library</Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" aria-label="More"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => updateNotebook(nb.id, { pinned: !nb.pinned || undefined })}>{nb.pinned ? <PinOff /> : <Pin />} {nb.pinned ? 'Unpin' : 'Pin to the top'}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSubject(true)}><FolderOpen /> {nb.subject ? 'Change subject' : 'Set a subject'}</DropdownMenuItem>
            {nb.guide ? <DropdownMenuItem onSelect={() => download(`${fileName(nb.title)}.md`, guideMarkdown(nb), 'text/markdown')}><FileDown /> Download study guide</DropdownMenuItem> : null}
            <DropdownMenuItem onSelect={async () => download(`${fileName(nb.title)}.json`, JSON.stringify(await exportAll(nb.id)), 'application/json')}><Download /> Export notebook</DropdownMenuItem>
            <DropdownMenuItem onSelect={async () => { await updateNotebook(nb.id, { archived: !nb.archived || undefined }); toast(nb.archived ? 'Back in your library and reviews.' : 'Archived. Its cards stay out of reviews until you bring it back.', 'ok'); }}>{nb.archived ? <ArchiveRestore /> : <Archive />} {nb.archived ? 'Take out of the archive' : 'Archive'}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={async () => { if (confirm(`Delete "${nb.title}", its notes and its ${cards.length} card${cards.length === 1 ? '' : 's'}? This cannot be undone.`)) { await deleteNotebook(nb.id); router.push('/'); } }}><Trash2 /> Delete notebook</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <header className="relative overflow-hidden rounded-[32px] border border-border/70 bg-card px-5 py-6 shadow-[0_1px_2px_rgb(0_0_0/.04),0_14px_40px_-24px_rgb(0_0_0/.22)] sm:px-9 sm:py-9">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill>{nb.sources.length} source{nb.sources.length === 1 ? '' : 's'}</Pill>
              <Pill>{cards.length} card{cards.length === 1 ? '' : 's'}</Pill>
              {nb.subject ? <Pill>{nb.subject}</Pill> : null}
              {nb.archived ? <Pill tone="ok">Archived</Pill> : null}
              {nb.guide ? <Pill tone={nb.guide.engine === 'ai' ? 'accent' : 'plain'}>{nb.guide.engine === 'ai' ? 'AI study set' : 'Built-in generator'}</Pill> : null}
            </div>
            <textarea
              rows={1}
              defaultValue={nb.title}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
              onBlur={(e) => e.target.value.trim() && e.target.value !== nb.title && updateNotebook(nb.id, { title: e.target.value.replace(/\s+/g, ' ').trim() })}
              className="mt-3 w-full resize-none overflow-hidden bg-transparent font-display text-[30px] leading-[1.04] font-semibold tracking-[-0.045em] outline-none [field-sizing:content] sm:text-[46px]"
              aria-label="Notebook title"
            />
          </div>
          <div className="flex flex-col items-center gap-1"><Ring value={cards.length ? learned / cards.length : 0} size={72} /><span className="text-[11px] text-muted-foreground">Learned</span></div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button size="lg" disabled={!cards.length} onClick={() => (due || allowed ? router.push(`/review?nb=${nb.id}`) : setPractice(true))}>{due ? `Review ${due} due` : allowed ? `Learn ${allowed} new card${allowed === 1 ? '' : 's'}` : 'Practice'} <ArrowRight className="size-4" /></Button>
          {due || allowed ? <Button size="lg" variant="line" onClick={() => setPractice(true)}><Dumbbell className="size-4" /> Practice</Button> : null}
          <Button size="lg" variant="line" onClick={() => setTab('recall')}>Blank page recall</Button>
          <label className="flex h-12 items-center gap-2 rounded-full border border-border bg-muted/60 px-4 text-[13.5px] text-muted-foreground" title="Gaps stay under about a third of the time left, so the last review lands before your date.">
            Need it by
            <input type="date" value={nb.examDate ?? ''} min={today()} onChange={(e) => updateNotebook(nb.id, { examDate: e.target.value || undefined })} className="bg-transparent text-foreground outline-none" />
          </label>
        </div>
      </header>

      {step ? <BuildProgress step={step} /> : null}

      <div ref={tabsTop} aria-hidden />
      <div className="no-scrollbar sticky top-[72px] z-30 -mx-4 mt-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-full border border-border/70 bg-card/85 p-1 shadow-[0_8px_24px_-16px_rgb(0_0_0/.3)] backdrop-blur-xl">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={clsx('rounded-full px-3.5 py-2 text-[13.5px] whitespace-nowrap transition', tab === t.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === 'guide' && <GuideView nb={nb} building={!!step} onBuild={build} />}
        {tab === 'cards' && <CardsView key={search.get('q') ?? ''} nb={nb} cards={cards} query={search.get('q') ?? ''} />}
        {tab === 'notes' && <NotesView nb={nb} open={search.get('note')} />}
        {tab === 'quiz' && <QuizView nb={nb} cards={cards} />}
        {tab === 'recall' && <RecallView nb={nb} />}
        {tab === 'ask' && <AskView nb={nb} />}
        {tab === 'refs' && <RefsView nb={nb} />}
        {tab === 'sources' && <SourcesView nb={nb} open={search.get('source')} />}
      </div>

      <Practice open={practice} onClose={() => setPractice(false)} cards={cards} nb={nb.id} />
      <Sheet open={subject} onClose={() => setSubject(false)} title="Subject" description="Group notebooks in your library, for example Biology or Spanish.">
        <form onSubmit={async (e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('subject') ?? '').trim().slice(0, 60); await updateNotebook(nb.id, { subject: v || undefined }); setSubject(false); }}>
          <input name="subject" list="subjects" autoFocus defaultValue={nb.subject} aria-label="Subject" placeholder="Leave empty for none" className={field} />
          <datalist id="subjects">{subjects.map((x) => <option key={x} value={x} />)}</datalist>
          <div className="mt-4 flex justify-end"><Button type="submit">Save</Button></div>
        </form>
      </Sheet>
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
