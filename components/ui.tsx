'use client';
import { clsx } from 'clsx';
import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Button({ variant = 'ink', size = 'md', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'ink' | 'soft' | 'ghost' | 'line'; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      {...p}
      className={clsx('inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[transform,background,color,opacity] active:scale-[.98] disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' && 'px-3.5 py-1.5 text-[13px]', size === 'md' && 'px-4.5 py-2.5 text-[14px]', size === 'lg' && 'px-6 py-3.5 text-[15px]',
        variant === 'ink' && 'btn-ink hover:scale-[1.02]',
        variant === 'soft' && 'bg-surface-2 text-ink hover:bg-surface-3',
        variant === 'line' && 'border border-line-2 bg-surface text-ink hover:border-ink/30',
        variant === 'ghost' && 'text-mist hover:bg-surface-2 hover:text-ink',
        className)}
    />
  );
}

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={clsx('rounded-[24px] border border-line bg-surface', className)} />;
}

export function Pill({ children, className, tone = 'plain' }: { children: React.ReactNode; className?: string; tone?: 'plain' | 'accent' | 'ok' | 'warn' }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium',
      tone === 'plain' && 'bg-surface-2 text-mist', tone === 'accent' && 'bg-accent-soft text-accent', tone === 'ok' && 'bg-ok-soft text-ok', tone === 'warn' && 'bg-warn-soft text-warn', className)}>
      {children}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={clsx('text-[11px] font-medium tracking-[0.16em] text-fog uppercase', className)}>{children}</p>;
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', esc);
    return () => { document.documentElement.style.overflow = ''; window.removeEventListener('keydown', esc); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" />
      <div className={clsx('rise relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-line bg-canvas shadow-[0_30px_80px_-30px_rgba(11,11,12,.45)] sm:rounded-[28px]', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.03em]">{title}</h2>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full bg-surface-2 text-mist hover:text-ink" aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="pb-safe overflow-y-auto px-5 pb-5">{children}</div>
      </div>
    </div>
  );
}

export function Meter({ value, target, className }: { value: number; target?: number; className?: string }) {
  return (
    <div className={clsx('relative h-2 rounded-full bg-surface-3', className)}>
      <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
      {target !== undefined ? <div className="absolute -top-1 h-4 w-0.5 rounded bg-accent" style={{ left: `${target * 100}%` }} title={`Target ${Math.round(target * 100)}%`} /> : null}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="dot-grid flex flex-col items-center rounded-[24px] border border-dashed border-line-2 px-6 py-12 text-center">
      <h3 className="font-display text-[19px] font-semibold tracking-[-0.03em]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-mist">{text}</p>
      {children ? <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} aria-hidden />;
}
