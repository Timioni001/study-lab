'use client';
import { useRef, useState } from 'react';
import { clsx } from 'clsx';
import { FileText, Globe, Type, UploadCloud } from 'lucide-react';
import { extractFile } from '@/lib/extract';
import { importWikipedia } from '@/lib/ai';
import { uid } from '@/lib/store';
import type { Source } from '@/lib/types';
import { Button, Spinner } from './ui';
import { toast } from './Toast';

type Tab = 'files' | 'text' | 'wiki';

export function AddSources({ onAdd, busyLabel = 'Add' }: { onAdd: (s: Source[]) => Promise<void> | void; busyLabel?: string }) {
  const [tab, setTab] = useState<Tab>('files');
  const [busy, setBusy] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [wiki, setWiki] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function files(list: FileList | File[]) {
    const arr = [...list];
    if (!arr.length) return;
    const out: Source[] = [];
    for (const f of arr) {
      try {
        setBusy(`Reading ${f.name}`);
        const x = await extractFile(f, (d, t) => setBusy(`Reading ${f.name}: page ${d} of ${t}`));
        if (x.text.trim().length < 80) { toast(`${f.name} has almost no text. If it is a scan, copy the text in instead.`, 'warn'); continue; }
        out.push({ id: uid(), title: x.title, kind: x.kind, text: x.text, pages: x.pages, addedAt: Date.now() });
      } catch (e) {
        toast(e instanceof Error ? e.message : `Could not read ${f.name}.`, 'warn');
      }
    }
    setBusy(out.length ? 'Saving' : null);
    if (out.length) await onAdd(out);
    setBusy(null);
  }

  async function addText() {
    if (text.trim().length < 80) return toast('Paste at least a paragraph so there is something to learn from.', 'warn');
    if (text.length > 3_000_000) return toast('That is more than 3 million characters. Split it into a few sources.', 'warn');
    setBusy('Saving');
    await onAdd([{ id: uid(), title: title.trim() || text.trim().split('\n')[0].slice(0, 60), kind: 'text', text, addedAt: Date.now() }]);
    setText(''); setTitle(''); setBusy(null);
  }

  async function addWiki() {
    if (!wiki.trim()) return;
    setBusy('Fetching from Wikipedia');
    try {
      const w = await importWikipedia(wiki.trim());
      await onAdd([{ id: uid(), title: w.title, kind: 'wiki', text: w.text, url: w.url, addedAt: Date.now() }]);
      setWiki('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Wikipedia did not answer.', 'warn');
    }
    setBusy(null);
  }

  const tabs: { id: Tab; label: string; icon: typeof FileText }[] = [
    { id: 'files', label: 'PDF or file', icon: FileText },
    { id: 'text', label: 'Paste text', icon: Type },
    { id: 'wiki', label: 'Wikipedia', icon: Globe },
  ];

  return (
    <div>
      <div className="mb-3 flex gap-1 rounded-full bg-surface-2 p-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={clsx('flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-[13px] transition', tab === t.id ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(11,11,12,.08)]' : 'text-mist')}>
            <t.icon className="size-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {busy ? (
        <div className="flex h-44 flex-col items-center justify-center gap-3 rounded-[20px] border border-line bg-surface text-[14px] text-mist">
          <Spinner className="size-5 text-ink" /> {busy}
        </div>
      ) : tab === 'files' ? (
        <button
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); files(e.dataTransfer.files); }}
          className={clsx('dot-grid flex h-44 w-full flex-col items-center justify-center gap-2 rounded-[20px] border border-dashed text-center transition', drag ? 'border-ink bg-surface' : 'border-line-2 bg-surface/60 hover:border-ink/40')}
        >
          <span className="grid size-11 place-items-center rounded-full bg-surface shadow-[0_1px_2px_rgba(11,11,12,.1)]"><UploadCloud className="size-5" /></span>
          <span className="font-medium">Drop PDFs here or tap to choose</span>
          <span className="text-[12.5px] text-fog">PDF, TXT, Markdown or HTML. Read on your device.</span>
          <input ref={input} type="file" multiple accept=".pdf,.txt,.md,.markdown,.html,.htm,.csv,application/pdf,text/*" className="hidden" onChange={(e) => e.target.files && files(e.target.files)} />
        </button>
      ) : tab === 'text' ? (
        <div className="space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] outline-none focus:border-ink/40" />
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder="Paste lecture notes, an article or a chapter" className="w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] leading-relaxed outline-none focus:border-ink/40" />
          <div className="flex justify-end"><Button onClick={addText} disabled={!text.trim()}>{busyLabel}</Button></div>
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); addWiki(); }}>
          <input value={wiki} onChange={(e) => setWiki(e.target.value)} placeholder="Article title, for example Spaced repetition" className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] outline-none focus:border-ink/40" />
          <p className="px-1 text-[12.5px] text-fog">Imports the article text from English Wikipedia.</p>
          <div className="flex justify-end"><Button type="submit" disabled={!wiki.trim()}>{busyLabel}</Button></div>
        </form>
      )}
    </div>
  );
}
