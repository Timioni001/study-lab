'use client';
import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Download, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import type { Card as CardT, CardType, Notebook } from '@/lib/types';
import { addCards, removeCard, updateCard } from '@/lib/store';
import { generateCards } from '@/lib/ai';
import { daysBetween, today } from '@/lib/srs';
import { Button, Card, Empty, Pill, Sheet, Spinner } from '../ui';
import { toast } from '../Toast';
import { ImportDeck, importedNote } from '../ImportDeck';
import type { ImportResult } from '@/lib/deck-import';

const TYPE_LABEL: Record<CardType, string> = { qa: 'Question', cloze: 'Fill the gap', why: 'Why' };

export function CardsView({ nb, cards }: { nb: Notebook; cards: CardT[] }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState<CardType | 'all'>('all');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<CardT | 'new' | null>(null);
  const shown = useMemo(() => cards.filter((c) => (type === 'all' || c.type === type) && (c.front + c.back).toLowerCase().includes(q.toLowerCase())), [cards, q, type]);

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
    const csv = cards.map((c) => [c.front, c.back, c.topic ?? ''].map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${nb.title.replace(/[^\w\s-]/g, '').trim() || 'cards'}.csv`;
    a.click();
  }

  if (!cards.length) {
    return (
      <Empty title="No flashcards yet" text="Make cards from your sources, or write your own. Writing a card yourself is a small act of recall too.">
        <Button onClick={more} disabled={busy || !nb.sources.length}>{busy ? <Spinner /> : <Sparkles className="size-4" />} Make cards</Button>
        <Button variant="line" onClick={() => setEdit('new')}><Plus className="size-4" /> Write one</Button>
        <ImportDeck onCards={imported} size="md" variant="line" label="Import Anki or CSV" />
        <EditCard nb={nb} card={edit} onClose={() => setEdit(null)} />
      </Empty>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5">
          <Search className="size-4 text-fog" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${cards.length} cards`} className="w-full bg-transparent text-[14px] outline-none" />
        </label>
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {(['all', 'qa', 'cloze', 'why'] as const).map((t) => (
            <button key={t} onClick={() => setType(t)} className={clsx('rounded-full px-3.5 py-2 text-[13px] whitespace-nowrap', type === t ? 'bg-ink text-white' : 'bg-surface-2 text-mist')}>{t === 'all' ? 'All' : TYPE_LABEL[t]}</button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={more} disabled={busy}>{busy ? <Spinner /> : <Sparkles className="size-3.5" />} More cards</Button>
        <Button size="sm" variant="line" onClick={() => setEdit('new')}><Plus className="size-3.5" /> Write a card</Button>
        <ImportDeck onCards={imported} label="Import" />
        <Button size="sm" variant="ghost" onClick={exportCsv}><Download className="size-3.5" /> Export for Anki</Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {shown.map((c) => (
          <Card key={c.id} className="group flex flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5"><Pill>{TYPE_LABEL[c.type]}</Pill>{c.topic ? <Pill className="max-w-[140px] truncate">{c.topic}</Pill> : null}</div>
              <State c={c} />
            </div>
            <p className="mt-3 text-[15px] leading-snug font-medium">{c.front}</p>
            <p className="mt-2 border-t border-dashed border-line pt-2 text-[14px] leading-snug text-mist">{c.back}</p>
            <div className="mt-3 flex justify-end gap-1 opacity-70 transition group-hover:opacity-100">
              <Button size="sm" variant="ghost" onClick={() => setEdit(c)} aria-label="Edit card"><Pencil className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => removeCard(c)} aria-label="Delete card"><Trash2 className="size-3.5" /></Button>
            </div>
          </Card>
        ))}
      </div>
      <EditCard nb={nb} card={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function State({ c }: { c: CardT }) {
  if (c.srs.state === 'new') return <span className="text-[12px] text-fog">New</span>;
  if (c.srs.state !== 'review') return <span className="text-[12px] text-foreground">Learning</span>;
  const d = daysBetween(today(), c.srs.due);
  return <span className={clsx('text-[12px]', d <= 0 ? 'text-foreground' : 'text-fog')}>{d <= 0 ? 'Due' : d === 1 ? 'Tomorrow' : `In ${d} days`}</span>;
}

function EditCard({ nb, card, onClose }: { nb: Notebook; card: CardT | 'new' | null; onClose: () => void }) {
  const isNew = card === 'new';
  const c = card && card !== 'new' ? card : null;
  return (
    <Sheet open={!!card} onClose={onClose} title={isNew ? 'Write a card' : 'Edit card'}>
      <form
        key={c?.id ?? 'new'}
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const front = String(f.get('front') ?? '').trim();
          const back = String(f.get('back') ?? '').trim();
          const topic = String(f.get('topic') ?? '').trim() || undefined;
          if (!front || !back) return;
          if (c) await updateCard({ ...c, front, back, topic });
          else await addCards(nb.id, [{ front, back, type: 'qa', topic }]);
          onClose();
        }}
      >
        <label className="block text-[13px] text-mist">Question<textarea name="front" defaultValue={c?.front} rows={3} required className="mt-1 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-ink/40" /></label>
        <label className="block text-[13px] text-mist">Answer<textarea name="back" defaultValue={c?.back} rows={3} required className="mt-1 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-ink/40" /></label>
        <label className="block text-[13px] text-mist">Topic, used to mix similar cards<input name="topic" defaultValue={c?.topic} className="mt-1 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-ink/40" /></label>
        <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Save card</Button></div>
      </form>
    </Sheet>
  );
}
