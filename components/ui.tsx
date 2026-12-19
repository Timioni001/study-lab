'use client';
// App-level building blocks on top of the shadcn/ui components in components/ui/.
import { clsx } from 'clsx';
import { Button as UIButton } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

type Variant = 'ink' | 'soft' | 'ghost' | 'line';
const VARIANT = { ink: 'default', soft: 'secondary', ghost: 'ghost', line: 'outline' } as const;
const SIZE = { sm: 'sm', md: 'default', lg: 'lg' } as const;

export function Button({ variant = 'ink', size = 'md', ...p }: Omit<React.ComponentProps<typeof UIButton>, 'variant' | 'size'> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  return <UIButton variant={VARIANT[variant]} size={SIZE[size]} {...p} />;
}

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={clsx('rounded-[28px] border border-border/70 bg-card shadow-[0_1px_2px_rgb(0_0_0/.04),0_10px_30px_-18px_rgb(0_0_0/.16)]', className)} />;
}

export function Pill({ children, className, tone = 'plain' }: { children: React.ReactNode; className?: string; tone?: 'plain' | 'accent' | 'ok' | 'warn' }) {
  return <Badge variant={tone === 'accent' ? 'default' : tone === 'ok' ? 'outline' : 'muted'} className={clsx('px-2.5 py-1 text-[11.5px]', className)}>{children}</Badge>;
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={clsx('text-[12px] font-medium text-muted-foreground', className)}>{children}</p>;
}

export function Sheet({ open, onClose, title, children, wide, description }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean; description?: string }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={wide ? 'sm:max-w-2xl' : undefined}>
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="font-display text-[22px] font-semibold tracking-[-0.03em]">{title}</DialogTitle>
          <DialogDescription className={description ? undefined : 'sr-only'}>{description ?? title}</DialogDescription>
        </DialogHeader>
        <div>{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function Meter({ value, target, className }: { value: number; target?: number; className?: string }) {
  return (
    <div className={clsx('relative', className)}>
      <Progress value={Math.max(0, Math.min(1, value)) * 100} />
      {target !== undefined ? <div className="absolute -top-1 h-4 w-0.5 rounded bg-foreground" style={{ left: `${target * 100}%` }} title={`Target ${Math.round(target * 100)}%`} /> : null}
    </div>
  );
}

/** A ring gauge like the reference dashboards: black arc on a light track. */
export function Ring({ value, size = 64, stroke = 7, label, className, dark }: { value: number; size?: number; stroke?: number; label?: React.ReactNode; className?: string; dark?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={clsx('relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={dark ? 'stroke-white/15' : 'stroke-[#ececec]'} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} className={clsx('transition-[stroke-dashoffset] duration-700', dark ? 'stroke-white' : 'stroke-foreground')} />
      </svg>
      <span className="absolute font-display text-[13px] font-semibold tabular-nums">{label ?? `${Math.round(v * 100)}%`}</span>
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="dot-grid flex flex-col items-center rounded-[28px] border border-dashed border-line-2 bg-card/50 px-6 py-12 text-center">
      <h3 className="font-display text-[20px] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-muted-foreground">{text}</p>
      {children ? <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} aria-hidden />;
}
