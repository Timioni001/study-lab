'use client';
import { useRouter } from 'next/navigation';
import { AddSources } from './AddSources';
import { Sheet } from './ui';
import { addCards, createNotebook, saveNotebook } from '@/lib/store';
import { ImportDeck, importedNote } from './ImportDeck';
import { toast } from './Toast';
import type { ImportResult } from '@/lib/deck-import';
import { SAMPLE_TEXT, SAMPLE_TITLE } from '@/lib/sample';
import type { Source } from '@/lib/types';

export function NewNotebook({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  async function create(sources: Source[]) {
    const nb = createNotebook(sources.length === 1 ? sources[0].title : `${sources[0].title} and ${sources.length - 1} more`);
    nb.sources = sources;
    await saveNotebook(nb);
    onClose();
    router.push(`/n/${nb.id}?build=1`);
  }
  async function fromDeck(r: ImportResult) {
    const nb = createNotebook(r.title);
    await saveNotebook(nb);
    const n = await addCards(nb.id, r.cards);
    toast(importedNote(n, r.cards.length, r.skipped), 'ok');
    onClose();
    router.push(`/n/${nb.id}?tab=cards`);
  }
  return (
    <Sheet open={open} onClose={onClose} title="New notebook">
      <p className="mb-4 text-[14px] text-mist">Add what you need to learn. Study Lab makes a study guide, flashcards and a practice test from it.</p>
      <AddSources onAdd={create} busyLabel="Create notebook" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <p className="text-[13.5px] text-mist">Moving from Anki? Bring a deck (.apkg) or a CSV. Review progress comes with it.</p>
        <ImportDeck onCards={fromDeck} variant="line" />
      </div>
    </Sheet>
  );
}

export function useSampleNotebook() {
  const router = useRouter();
  return async () => {
    const nb = createNotebook(SAMPLE_TITLE);
    nb.sources = [{ id: crypto.randomUUID(), title: SAMPLE_TITLE, kind: 'text', text: SAMPLE_TEXT, addedAt: Date.now() }];
    await saveNotebook(nb);
    router.push(`/n/${nb.id}?build=1`);
  };
}
