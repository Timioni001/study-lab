'use client';
import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Download, Flag, ListChecks, Pause, Pencil, Play, Plus, RotateCcw, Search, Sparkles, Tag, Trash2, X } from 'lucide-react';
import type { Card as CardT, CardType, Notebook } from '@/lib/types';
import { addCards, changeCards, updateCard } from '@/lib/store';
import { generateCards } from '@/lib/ai';
import { download, fileName } from '@/lib/download';
import { hardness, isLeech } from '@/lib/session';
import { daysBetween, isDue, newSrs, today } from '@/lib/srs';
import { Button, Card, Empty, field, Pill, select, Sheet, Spinner } from '../ui';
import { toast } from '../Toast';
import { EditCard } from '../EditCard';
import { ImportDeck, importedNote } from '../ImportDeck';
import type { ImportResult } from '@/lib/deck-import';

const TYPE_LABEL: Record<CardType, string> = { qa: 'Question', cloze: 'Fill the gap', why: 'Why' };
const SHOW = {
  all: ['Any status', () => true],
  new: ['New', (c) => c.srs.state === 'new' && !c.suspended],
  due: ['Due', (c) => isDue(c)],
  flagged: ['Flagged', (c) => !!c.flagged],
  hard: ['Often missed', isLeech],
  paused: ['Paused', (c) => !!c.suspended],
} satisfies Record<string, [string, (c: CardT) => boolean]>;
const SORT = {
  added: ['Oldest first', (a, b) => a.createdAt - b.createdAt],
  newest: ['Newest first', (a, b) => b.createdAt - a.createdAt],
  due: ['Due soonest', (a, b) => (a.srs.state === 'new' ? 1 : 0) - (b.srs.state === 'new' ? 1 : 0) || a.srs.due.localeCompare(b.srs.due)],
  hard: ['Hardest', (a, b) => hardness(b) - hardness(a)],
  az: ['A to Z', (a, b) => a.front.localeCompare(b.front)],
} satisfies Record<string, [string, (a: CardT, b: CardT) => number]>;
const PAGE = 60;

export function CardsView({ nb, cards, query = '' }: { nb: Notebook; cards: CardT[]; query?: string }) {
  const [q, setQ] = useState(query);
  const [type, setType] = useState<CardType | 'all'>('all');
  const [show, setShow] = useState<keyof typeof SHOW>('all');
  const [sort, setSort] = useState<keyof typeof SORT>('added');
  const [topic, setTopic] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [retopic, setRetopic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<CardT | 'new' | null>(null);
  const topics = useMemo(() => [...new Set(cards.map((c) => c.topic).filter((t): t is string => !!t))].sort((a, b) => a.localeCompare(b)), [cards]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const test: (c: CardT) => boolean = SHOW[show][1];
    return cards.filter((c) => (type === 'all' || c.type === type) && (!topic || c.topic === topic) && test(c) && (!s || c.front.toLowerCase().includes(s) || c.back.toLowerCase().includes(s))).sort(SORT[sort][1]);
  }, [cards, q, type, show, sort, topic]);

  async function more() {
    if (!nb.sources.length) { toast('Add a source in the Sources tab first. New cards are made from your sources.', 'info'); return; }
    setBusy(true);
    const r = await generateCards(nb, cards, 15);
    const n = await addCards(nb.id, r.data);
    setBusy(false);
    toast(r.note ?? (n ? `Added ${n} new cards.` : 'No new cards found. Add another source for more.'), r.note ? 'warn' : 'ok');
  }

  async function imported(r: ImportResult) {
    const n = await addCards(nb.id, r.cards);
    toast(importedNote(n, r.cards.length, r.skipped), n ? 'ok' : 'info');
  }

  function exportCsv() {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    download(`${fileName(nb.title, 'cards')}.csv`, cards.map((c) => [c.front, c.back, c.topic ?? ''].map(esc).join(',')).join('\n'), 'text/csv');
  }

  const editor = <EditCard notebookId={nb.id} open={!!edit} card={edit === 'new' ? null : edit} topics={topics} onClose={() => setEdit(null)} />;

  if (!cards.length) {
    return (
      <Empty title="No flashcards yet" text="Make cards from your sources, or write your own. Writing a card yourself is a small act of recall too.">
        <Button onClick={more} disabled={busy || !nb.sources.length}>{busy ? <Spinner /> : <Sparkles className="size-4" />} Make cards</Button>
        <Button variant="line" onClick={() => setEdit('new')}><Plus className="size-4" /> Write one</Button>
        <ImportDeck onCards={imported} size="md" variant="line" label="Import Anki or CSV" />
        {editor}
      </Empty>
    );
  }

  // Only cards still on screen count, so a filter change cannot hide what a bulk action will touch.
  const chosen = picked ? shown.filter((c) => picked.has(c.id)) : [];
  const bulk = async (change: (c: CardT) => CardT | null, note: string) => {
    await changeCards(nb.id, new Set(chosen.map((c) => c.id)), change);
    toast(`${note} ${chosen.length} card${chosen.length === 1 ? '' : 's'}.`, 'ok');
    setPicked(new Set());
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5">
          <Search className="size-4 text-fog" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cards" placeholder={`Search ${cards.length} cards`} className="w-full bg-transparent text-[14px] outline-none focus-visible:outline-none" />
          {q ? <button onClick={() => setQ('')} aria-label="Clear search"><X className="size-4 text-fog" /></button> : null}
        </label>
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {(['all', 'qa', 'cloze', 'why'] as const).map((t) => (
            <button key={t} onClick={() => setType(t)} aria-pressed={type === t} className={clsx('rounded-full px-3.5 py-2 text-[13px] whitespace-nowrap', type === t ? 'bg-ink text-background' : 'bg-surface-3/60 text-mist')}>{t === 'all' ? 'All' : TYPE_LABEL[t]}</button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select aria-label="Status" value={show} onChange={(e) => setShow(e.target.value as keyof typeof SHOW)} className={select}>{Object.entries(SHOW).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        {topics.length ? <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={`${select} max-w-[180px]`}><option value="">Any topic</option>{topics.map((t) => <option key={t}>{t}</option>)}</select> : null}
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORT)} className={select}>{Object.entries(SORT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <span className="ml-1 text-[13px] text-muted-foreground tabular-nums">{shown.length} of {cards.length}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={more} disabled={busy}>{busy ? <Spinner /> : <Sparkles className="size-3.5" />} More cards</Button>
        <Button size="sm" variant="line" onClick={() => setEdit('new')}><Plus className="size-3.5" /> Write a card</Button>
        <Button size="sm" variant={picked ? 'soft' : 'ghost'} aria-pressed={!!picked} onClick={() => setPicked(picked ? null : new Set())}><ListChecks className="size-3.5" /> {picked ? 'Stop selecting' : 'Select'}</Button>
        <ImportDeck onCards={imported} label="Import" />
        <Button size="sm" variant="ghost" onClick={exportCsv}><Download className="size-3.5" /> Export for Anki</Button>
      </div>

      {picked ? (
        <div className="sticky top-[132px] z-20 mt-3 flex flex-wrap items-center gap-1 rounded-[22px] border border-line bg-surface p-2 pl-4 shadow-[0_12px_32px_-18px_rgb(0_0_0/.4)]">
          <span className="mr-2 text-[13.5px] font-medium tabular-nums">{chosen.length} selected</span>
          <Button size="sm" variant="ghost" onClick={() => setPicked(new Set(chosen.length === shown.length ? [] : shown.map((c) => c.id)))}>{chosen.length === shown.length ? 'Clear' : `Select all ${shown.length}`}</Button>
          <Button size="sm" variant="ghost" disabled={!chosen.length} onClick={() => { const on = !chosen.every((c) => c.flagged); bulk((c) => ({ ...c, flagged: on || undefined }), on ? 'Flagged' : 'Took the flag off'); }}><Flag className="size-3.5" /> Flag</Button>
          <Button size="sm" variant="ghost" disabled={!chosen.length} onClick={() => { const on = !chosen.every((c) => c.suspended); bulk((c) => ({ ...c, suspended: on || undefined }), on ? 'Paused' : 'Resumed'); }}><Pause className="size-3.5" /> {chosen.length && chosen.every((c) => c.suspended) ? 'Resume' : 'Pause'}</Button>
          <Button size="sm" variant="ghost" disabled={!chosen.length} onClick={() => setRetopic(true)}><Tag className="size-3.5" /> Topic</Button>
          <Button size="sm" variant="ghost" disabled={!chosen.length} onClick={() => { if (confirm(`Start ${chosen.length} card${chosen.length === 1 ? '' : 's'} again as new? Their schedule is lost.`)) bulk((c) => ({ ...c, srs: newSrs() }), 'Reset'); }}><RotateCcw className="size-3.5" /> Reset</Button>
          <Button size="sm" variant="ghost" disabled={!chosen.length} onClick={() => { if (confirm(`Delete ${chosen.length} card${chosen.length === 1 ? '' : 's'}? This cannot be undone.`)) bulk(() => null, 'Deleted'); }}><Trash2 className="size-3.5" /> Delete</Button>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {shown.slice(0, limit).map((c) => (
          <Card key={c.id} className={clsx('flex min-w-0 flex-col p-5', picked?.has(c.id) && 'ring-2 ring-ink')}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {picked ? <input type="checkbox" checked={picked.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.front}`} className="mr-1 size-[18px] accent-foreground" /> : null}
                <Pill>{TYPE_LABEL[c.type]}</Pill>{c.topic ? <Pill className="max-w-[140px] truncate">{c.topic}</Pill> : null}
              </div>
              <State c={c} />
            </div>
            <p className={clsx('mt-3 text-[15px] leading-snug font-medium [overflow-wrap:anywhere]', c.suspended && 'text-mist')}>{c.front}</p>
            <p className="mt-2 border-t border-line pt-2 text-[14px] leading-snug text-mist [overflow-wrap:anywhere]">{c.back}</p>
            {isLeech(c) ? <p className="mt-2 text-[12.5px] text-muted-foreground">Missed {c.srs.lapses} times. Split it or reword it, and it will stick better.</p> : null}
            <div className="mt-auto flex justify-end gap-1 pt-3">
              <Button size="sm" variant="ghost" onClick={() => updateCard({ ...c, flagged: !c.flagged || undefined })} aria-pressed={!!c.flagged} aria-label="Flag card"><Flag className={clsx('size-3.5', c.flagged && 'fill-current')} /></Button>
              <Button size="sm" variant="ghost" onClick={() => updateCard({ ...c, suspended: !c.suspended || undefined })} aria-label={c.suspended ? 'Resume card' : 'Pause card'} title={c.suspended ? 'Resume' : 'Pause: keep it, but stop asking'}>{c.suspended ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}</Button>
              <Button size="sm" variant="ghost" onClick={() => setEdit(c)} aria-label="Edit card"><Pencil className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => { if (confirm('Delete this card? This cannot be undone.')) changeCards(nb.id, new Set([c.id]), () => null); }} aria-label="Delete card"><Trash2 className="size-3.5" /></Button>
            </div>
          </Card>
        ))}
      </div>
      {!shown.length ? <p className="py-12 text-center text-[14px] text-muted-foreground">No cards match. Change the filters or the search.</p> : null}
      {shown.length > limit ? <div className="mt-5 text-center"><Button variant="line" onClick={() => setLimit((l) => l + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</Button></div> : null}
      {editor}
      <Sheet open={retopic} onClose={() => setRetopic(false)} title={`Set the topic for ${chosen.length} card${chosen.length === 1 ? '' : 's'}`}>
        <form onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('topic') ?? '').trim() || undefined; setRetopic(false); bulk((c) => ({ ...c, topic: t }), 'Changed the topic of'); }}>
          <input name="topic" list="bulk-topics" autoFocus aria-label="Topic" placeholder="Leave empty to remove the topic" className={field} />
          <datalist id="bulk-topics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
          <div className="mt-4 flex justify-end"><Button type="submit">Save</Button></div>
        </form>
      </Sheet>
    </div>
  );
}

function State({ c }: { c: CardT }) {
  const text = (t: string, strong = false) => <span className={clsx('shrink-0 text-[12px]', strong ? 'text-foreground' : 'text-fog')}>{t}</span>;
  if (c.suspended) return text('Paused');
  if (c.srs.state === 'new') return text('New');
  if (c.srs.state !== 'review') return text('Learning', true);
  const d = daysBetween(today(), c.srs.due);
  return text(d <= 0 ? 'Due' : d === 1 ? 'Tomorrow' : `In ${d} days`, d <= 0);
}
