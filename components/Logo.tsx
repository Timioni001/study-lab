import Link from 'next/link';
import { cn } from '@/lib/utils';

/** The study loop: one heavy ring with a gap where it restarts, and a dot for the next review. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="currentColor" d="M24 4a20 20 0 1 0 19.6 16h-9.3A11 11 0 1 1 24 13V4Z" />
      <circle cx="37" cy="11" r="5.5" fill="currentColor" />
    </svg>
  );
}

/** App icon: a black rounded square with the white mark. */
export function AppIcon({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-9 place-items-center rounded-[11px] bg-foreground text-white shadow-[0_1px_0_rgb(255_255_255/.2)_inset,0_6px_14px_-6px_rgb(0_0_0/.5)]', className)}>
      <Mark className="size-[58%]" />
    </span>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn('flex items-center gap-2.5 font-display text-[18px] font-semibold tracking-[-0.035em]', light && 'text-white', className)} aria-label="Study Lab home">
      <AppIcon className={light ? 'bg-white text-foreground' : undefined} />
      <span>Study Lab</span>
    </Link>
  );
}
