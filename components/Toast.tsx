'use client';
import { useEffect, useState } from 'react';
import { clsx } from 'clsx';

type Toast = { id: number; text: string; tone: 'ok' | 'warn' | 'info' };
let push: ((t: Omit<Toast, 'id'>) => void) | null = null;

export function toast(text: string, tone: Toast['tone'] = 'info') { push?.({ text, tone }); }

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x, { ...t, id }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.tone === 'warn' ? 7000 : 3800);
    };
    return () => { push = null; };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={clsx('rise pointer-events-auto max-w-md rounded-2xl border px-4 py-3 text-[13.5px] shadow-[0_12px_32px_-12px_rgba(11,11,12,.3)]',
          t.tone === 'warn' ? 'border-warn/20 bg-warn-soft text-warn' : t.tone === 'ok' ? 'border-line bg-ink text-white' : 'border-line bg-surface text-ink')}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
