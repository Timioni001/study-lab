'use client';
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button, Spinner } from './ui';
import { toast } from './Toast';
import { IMPORT_ACCEPT, importDeckFile, type ImportResult } from '@/lib/deck-import';

/** A button that reads an Anki deck or CSV file and hands the cards on. */
export function ImportDeck({ onCards, label = 'Import deck', size = 'sm', variant = 'ghost' }: { onCards: (r: ImportResult) => Promise<void>; label?: string; size?: 'sm' | 'md' | 'lg'; variant?: 'ghost' | 'line' }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const r = await importDeckFile(file);
      if (!r.cards.length) toast('No cards found in that file. Each row needs a front and a back.', 'warn');
      else await onCards(r);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that file.', 'warn');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }
  return (
    <>
      <Button type="button" size={size} variant={variant} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner /> : <Upload className="size-3.5" />} {label}
      </Button>
      <input ref={input} type="file" accept={IMPORT_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </>
  );
}

export function importedNote(added: number, total: number, skipped: number): string {
  const parts = [`Added ${added} ${added === 1 ? 'card' : 'cards'}.`];
  if (total > added) parts.push(`${total - added} were already here.`);
  if (skipped) parts.push(`${skipped} had no text on one side and were left out.`);
  return parts.join(' ');
}
