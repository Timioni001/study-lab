'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { BookText, CalendarDays, ChartNoAxesColumn, FileText, Layers, Moon, NotebookPen, Plus, Search, Settings2, Timer, type LucideIcon } from 'lucide-react';
import { allCards, getNotes, listNotebooks } from '@/lib/store';
import { searchAll, type Hit } from '@/lib/search';
import { setTheme } from '@/lib/theme';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

type Lib = Parameters<typeof searchAll>[1];
interface Row { key: string; title: string; detail: string; icon: LucideIcon; run: () => void }
const ICON: Record<Hit['kind'], LucideIcon> = { notebook: BookText, card: Layers, note: NotebookPen, source: FileText };

export const openCommand = () => window.dispatchEvent(new Event('studylab:command'));

/** Search and actions from anywhere. Ctrl K or Cmd K. */
export function Command() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [lib, setLib] = useState<Lib | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => { setQ(''); setAt(0); setOpen(true); };
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); } };
    window.addEventListener('studylab:command', show);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('studylab:command', show); window.removeEventListener('keydown', key); };
  }, []);

  useEffect(() => {
    if (!open) return;
    let live = true;
    (async () => {
      const notebooks = await listNotebooks();
      const [cards, notes] = await Promise.all([allCards(true), Promise.all(notebooks.map(async (n) => (await getNotes(n.id)).map((x) => ({ ...x, notebookId: n.id }))))]);
      if (live) setLib({ notebooks, cards, notes: notes.flat() });
    })();
    return () => { live = false; };
  }, [open]);

  const rows = useMemo<Row[]>(() => {
    const go = (href: string) => () => router.push(href);
    const fire = (name: string) => () => window.dispatchEvent(new Event(name));
    const actions: Row[] = [
      { key: 'review', title: 'Start review', detail: 'Due and new cards', icon: Layers, run: go('/review') },
      { key: 'new', title: 'New notebook', detail: 'From a PDF, text or Wikipedia', icon: Plus, run: fire('studylab:new') },
      { key: 'plan', title: 'Plan', detail: 'Exams and calendar', icon: CalendarDays, run: go('/plan') },
      { key: 'progress', title: 'Progress', detail: 'Retention, activity, hard cards', icon: ChartNoAxesColumn, run: go('/progress') },
      { key: 'focus', title: 'Focus timer', detail: 'Start a timed block', icon: Timer, run: fire('studylab:focus') },
      { key: 'theme', title: 'Switch light or dark', detail: 'Theme', icon: Moon, run: () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') },
      { key: 'settings', title: 'Settings', detail: 'AI key, limits, backup', icon: Settings2, run: go('/settings') },
    ];
    const s = q.trim().toLowerCase();
    if (!s) return actions;
    const hits = lib ? searchAll(q, lib) : [];
    return [...hits.map((h) => ({ key: `${h.kind}:${h.id}`, title: h.title, detail: h.detail, icon: ICON[h.kind], run: go(h.href) })), ...actions.filter((a) => `${a.title} ${a.detail}`.toLowerCase().includes(s))];
  }, [q, lib, router]);

  const pick = (r?: Row) => { if (r) { setOpen(false); r.run(); } };
  const move = (to: number) => { setAt(to); list.current?.children[to]?.scrollIntoView({ block: 'nearest' }); };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="gap-0 p-2 max-sm:bottom-auto max-sm:top-3 max-sm:mx-3 max-sm:w-auto max-sm:rounded-[28px] sm:top-[14%] sm:max-w-xl sm:translate-y-0 sm:p-2">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Search notebooks, cards, notes and sources, or run an action.</DialogDescription>
        <label className="flex items-center gap-3 px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="Search everything, or type an action" role="combobox" aria-expanded aria-controls="cmd-list" aria-activedescendant={rows[at] ? `cmd-${at}` : undefined}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); move(Math.min(rows.length - 1, at + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); move(Math.max(0, at - 1)); }
              else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); pick(rows[at]); }
            }}
            className="w-full bg-transparent text-[16px] outline-none focus-visible:outline-none" />
        </label>
        <div ref={list} id="cmd-list" role="listbox" aria-label="Results" className="max-h-[52dvh] overflow-y-auto border-t border-border pt-1.5">
          {rows.map((r, i) => (
            <button key={r.key} id={`cmd-${i}`} role="option" aria-selected={i === at} tabIndex={-1} onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(r)} className={clsx('flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left', i === at && 'bg-muted')}>
              <r.icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0"><span className="block truncate text-[14.5px]">{r.title}</span><span className="block truncate text-[12.5px] text-muted-foreground">{r.detail}</span></span>
            </button>
          ))}
        </div>
        {!rows.length ? <p className="px-4 py-6 text-center text-[14px] text-muted-foreground">Nothing matches &quot;{q}&quot;.</p> : null}
      </DialogContent>
    </Dialog>
  );
}
