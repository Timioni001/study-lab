import Link from 'next/link';
import { clsx } from 'clsx';

/** One gesture: a heavy ring, the study loop. One twist: a gap where the loop restarts, marked by a red dot. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="currentColor" d="M24 4a20 20 0 1 0 19.6 16h-9.3A11 11 0 1 1 24 13V4Z" />
      <circle cx="37" cy="11" r="5.5" fill="var(--color-accent)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={clsx('flex items-center gap-2 font-display text-[17px] font-semibold tracking-[-0.04em]', className)} aria-label="Study Lab home">
      <Mark className="size-6" />
      <span>Study Lab</span>
    </Link>
  );
}
