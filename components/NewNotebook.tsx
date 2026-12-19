'use client';
import { useRouter } from 'next/navigation';
import { AddSources } from './AddSources';
import { Sheet } from './ui';
import { createNotebook, saveNotebook } from '@/lib/store';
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
  return (
    <Sheet open={open} onClose={onClose} title="New notebook">
      <p className="mb-4 text-[14px] text-mist">Add what you need to learn. Study Lab makes a study guide, flashcards and a practice test from it.</p>
      <AddSources onAdd={create} busyLabel="Create notebook" />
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
