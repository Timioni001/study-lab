'use client';
import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Download, Eye, FileInput, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Note, Notebook } from '@/lib/types';
import { deleteNote, getNotebook, saveNote, saveNotebook, uid } from '@/lib/store';
import { download, fileName } from '@/lib/download';
import { useNotes } from '../hooks';
import { Button, Card, Empty } from '../ui';
import { EditCard, type Draft } from '../EditCard';
import { Markdown } from '../Markdown';
import { toast } from '../Toast';

const blank = (): Note => ({ id: uid(), title: '', body: '', createdAt: Date.now(), updatedAt: Date.now() });

export function NotesView({ nb, open }: { nb: Notebook; open?: string | null }) {
  const notes = useNotes(nb.id);
  const [id, setId] = useState<string | null>(open ?? null);
  useEffect(() => { if (open) setId(open); }, [open]);
  if (!notes) return <div className="skeleton h-72 rounded-[28px]" />;
  const add = async () => { const n = blank(); await saveNote(nb.id, n); setId(n.id); };
  if (!notes.length) {
    return <Empty title="No notes yet" text="Write in your own words while you read. A note can then become a source for cards and tests."><Button onClick={add}><Plus className="size-4" /> Write a note</Button></Empty>;
  }
  const sorted = [...notes].sort((a, b) => b.createdAt - a.createdAt);
  const current = notes.find((n) => n.id === id) ?? sorted[0];
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="space-y-2">
        <Button variant="line" className="w-full" onClick={add}><Plus className="size-4" /> New note</Button>
        <ul className="max-h-[180px] space-y-1 overflow-y-auto lg:max-h-[60dvh]">
          {sorted.map((n) => (
            <li key={n.id}><button onClick={() => setId(n.id)} aria-current={n.id === current.id || undefined} className={clsx('w-full rounded-2xl px-4 py-3 text-left transition', n.id === current.id ? 'bg-card shadow-[0_1px_2px_rgb(0_0_0/.08)]' : 'hover:bg-card/60')}>
              <span className="block truncate text-[14px] font-medium">{n.title || 'Untitled note'}</span>
              <span className="block truncate text-[12.5px] text-muted-foreground">{n.body.slice(0, 80) || 'Empty'}</span>
            </button></li>
          ))}
        </ul>
      </div>
      <Editor key={current.id} nb={nb} note={current} onDeleted={() => setId(null)} />
    </div>
  );
}

function Editor({ nb, note, onDeleted }: { nb: Notebook; note: Note; onDeleted: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(false);
  const [state, setState] = useState<'saved' | 'saving'>('saved');
  const [draft, setDraft] = useState<Draft | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<Note | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = async () => {
    clearTimeout(timer.current);
    const n = pending.current;
    pending.current = null;
    if (n) await saveNote(nb.id, n);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  // Leaving the note, the tab or the page saves whatever is still waiting.
  useEffect(() => {
    const now = () => { void flushRef.current(); };
    window.addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', now);
    return () => { window.removeEventListener('pagehide', now); document.removeEventListener('visibilitychange', now); now(); };
  }, []);

  function change(next: { title?: string; body?: string }) {
    const n = { ...note, title, body, ...next, updatedAt: Date.now() };
    setTitle(n.title); setBody(n.body); setState('saving');
    pending.current = n;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => { await flush(); setState('saved'); }, 500);
  }

  const sourceId = `note-${note.id}`;
  const isSource = nb.sources.some((s) => s.id === sourceId);
  async function toSource() {
    if (body.trim().length < 80) return toast('Write at least a paragraph first, so there is something to make cards from.', 'warn');
    await flush();
    const fresh = await getNotebook(nb.id);
    if (!fresh) return;
    const s = { id: sourceId, title: title.trim() || 'My note', kind: 'text' as const, text: body, addedAt: Date.now() };
    await saveNotebook({ ...fresh, sources: isSource ? fresh.sources.map((x) => (x.id === sourceId ? s : x)) : [...fresh.sources, s] });
    toast(isSource ? 'Source updated.' : 'Added as a source. New cards and tests can use it now.', 'ok');
  }

  return (
    <Card className="flex min-h-[460px] flex-col p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <input value={title} onChange={(e) => change({ title: e.target.value })} placeholder="Untitled note" aria-label="Note title" className="min-w-0 flex-1 bg-transparent font-display text-[24px] font-semibold tracking-[-0.035em] outline-none focus-visible:outline-none" />
        <span className="pt-2 text-[12px] text-muted-foreground" role="status">{state === 'saved' ? 'Saved' : 'Saving'}</span>
      </div>
      {preview
        ? <div className="mt-4 flex-1">{body.trim() ? <Markdown text={body} /> : <p className="text-[14px] text-muted-foreground">Nothing written yet.</p>}</div>
        : <textarea ref={area} value={body} onChange={(e) => change({ body: e.target.value })} aria-label="Note" placeholder={'Write in your own words.\n\n# Heading, - list, **bold** and `code` all work.'} className="mt-4 min-h-[300px] w-full flex-1 resize-none bg-transparent text-[15.5px] leading-relaxed outline-none [field-sizing:content] focus-visible:outline-none" />}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-4">
        <Button size="sm" variant="soft" onClick={() => setPreview((p) => !p)}>{preview ? <Pencil className="size-3.5" /> : <Eye className="size-3.5" />} {preview ? 'Edit' : 'Preview'}</Button>
        <Button size="sm" variant="line" onClick={toSource}><FileInput className="size-3.5" /> {isSource ? 'Update source' : 'Use as a source'}</Button>
        <Button size="sm" variant="line" title="Select text first to use it as the answer" onClick={() => {
          const t = area.current;
          setDraft({ back: t ? t.value.slice(t.selectionStart, t.selectionEnd).trim() : window.getSelection()?.toString().trim(), topic: title.trim().slice(0, 40) || undefined });
        }}><Layers className="size-3.5" /> Make a card</Button>
        <span className="ml-auto flex items-center gap-1">
          <span className="mr-1 text-[12px] text-muted-foreground tabular-nums">{body.trim() ? body.trim().split(/\s+/).length : 0} words</span>
          <Button size="sm" variant="ghost" aria-label="Download as Markdown" onClick={() => download(`${fileName(title, 'note')}.md`, `# ${title || 'Untitled note'}\n\n${body}\n`, 'text/markdown')}><Download className="size-4" /></Button>
          <Button size="sm" variant="ghost" aria-label="Delete note" onClick={async () => {
            if (!confirm(`Delete "${title || 'Untitled note'}"? This cannot be undone.`)) return;
            clearTimeout(timer.current); pending.current = null;
            await deleteNote(nb.id, note.id);
            onDeleted();
          }}><Trash2 className="size-4" /></Button>
        </span>
      </div>
      <EditCard notebookId={nb.id} open={!!draft} draft={draft ?? undefined} onClose={() => setDraft(null)} />
    </Card>
  );
}
