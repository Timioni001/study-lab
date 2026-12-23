'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { ArrowRight } from 'lucide-react';
import type { Card } from '@/lib/types';
import { buildSession, type Mode } from '@/lib/session';
import { Button, Choice, select, Sheet } from './ui';

const OPTIONS: { mode: Mode; title: string; text: string }[] = [
  { mode: 'weak', title: 'Hardest cards', text: 'The ones you miss most, worst first.' },
  { mode: 'cram', title: 'Everything', text: 'All cards mixed. Good the day before an exam.' },
  { mode: 'flagged', title: 'Flagged', text: 'Only cards you marked with a flag.' },
  { mode: 'new', title: 'Extra new cards', text: 'Go past the daily limit. These join your schedule.' },
];

/** Picks a custom session. Pass the cards it can draw from, and a notebook id to stay inside one. */
export function Practice({ open, onClose, cards, nb }: { open: boolean; onClose: () => void; cards: Card[]; nb?: string }) {
  const router = useRouter();
  const [picked, setMode] = useState<Mode | null>(null);
  const [limit, setLimit] = useState(20);
  const [topic, setTopic] = useState('');
  const topics = useMemo(() => [...new Set(cards.map((c) => c.topic).filter((t): t is string => !!t))].sort((a, b) => a.localeCompare(b)), [cards]);
  const count = (m: Mode) => buildSession(cards, { mode: m, topic: topic || undefined, newLeft: 0 }).length;
  // Hardest cards first, unless nothing has been missed yet.
  const mode = picked ?? (count('weak') ? 'weak' : 'cram');
  const n = Math.min(count(mode), limit || Infinity);
  return (
    <Sheet open={open} onClose={onClose} title="Practice" description="Extra practice does not change when your cards come back, so use it as much as you like.">
      <div className="space-y-5">
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="What to practice">
          {OPTIONS.map((o) => (
            <button key={o.mode} onClick={() => setMode(o.mode)} aria-pressed={mode === o.mode} className={clsx('rounded-2xl border p-4 text-left transition', mode === o.mode ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/40')}>
              <span className="flex justify-between gap-2 text-[14.5px] font-semibold">{o.title}<span className="font-normal text-muted-foreground tabular-nums">{count(o.mode)}</span></span>
              <span className="mt-1 block text-[12.5px] leading-snug text-muted-foreground">{o.text}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Choice label="How many cards" value={limit} onChange={setLimit} options={[[10, '10'], [20, '20'], [50, '50'], [0, 'All']]} />
          {nb && topics.length ? (
            <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" className={select}>
              <option value="">Any topic</option>{topics.map((t) => <option key={t}>{t}</option>)}
            </select>
          ) : null}
        </div>
        <Button size="lg" className="w-full" disabled={!n} onClick={() => {
          const p = new URLSearchParams({ mode });
          if (nb) p.set('nb', nb);
          if (topic) p.set('topic', topic);
          if (limit) p.set('n', String(limit));
          onClose();
          router.push(`/review?${p}`);
        }}>{n ? <>Start with {n} card{n === 1 ? '' : 's'} <ArrowRight className="size-4" /></> : 'No cards match'}</Button>
      </div>
    </Sheet>
  );
}
