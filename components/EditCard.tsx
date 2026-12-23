'use client';
import type { Card } from '@/lib/types';
import { addCards, updateCard } from '@/lib/store';
import { Button, field, Sheet } from './ui';
import { toast } from './Toast';

export type Draft = Partial<Pick<Card, 'front' | 'back' | 'topic'>>;

/** Writes a new card, or edits one when card is given. draft fills in a new card, for example from selected text. */
export function EditCard({ notebookId, open, card, draft, topics = [], onClose, onSaved }: { notebookId: string; open: boolean; card?: Card | null; draft?: Draft; topics?: string[]; onClose: () => void; onSaved?: (c: Card) => void }) {
  const from = card ?? draft;
  return (
    <Sheet open={open} onClose={onClose} title={card ? 'Edit card' : 'Write a card'}>
      <form
        key={card?.id ?? 'new'}
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const text = (k: string) => String(f.get(k) ?? '').trim();
          const front = text('front'), back = text('back'), topic = text('topic') || undefined;
          if (!front || !back) return;
          if (card) {
            const next = { ...card, front, back, topic };
            await updateCard(next);
            onSaved?.(next);
          } else {
            const n = await addCards(notebookId, [{ front, back, type: 'qa', topic }]);
            toast(n ? 'Card added.' : 'You already have a card with that question.', n ? 'ok' : 'info');
          }
          onClose();
        }}
      >
        <label className="block text-[13px] text-mist">Question<textarea name="front" defaultValue={from?.front} rows={3} required autoFocus className={`mt-1 ${field}`} /></label>
        <label className="block text-[13px] text-mist">Answer<textarea name="back" defaultValue={from?.back} rows={3} required className={`mt-1 ${field}`} /></label>
        <label className="block text-[13px] text-mist">Topic, used to mix similar cards<input name="topic" list="card-topics" defaultValue={from?.topic} className={`mt-1 ${field}`} /></label>
        <datalist id="card-topics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
        <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Save card</Button></div>
      </form>
    </Sheet>
  );
}
