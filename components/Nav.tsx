'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookOpen, House, Layers, Plus, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { useDueCount } from './hooks';
import { NewNotebook } from './NewNotebook';
import { Button } from './ui/button';

const LINKS = [
  { href: '/', label: 'Library', icon: House },
  { href: '/review', label: 'Review', icon: Layers },
  { href: '/method', label: 'Method', icon: BookOpen },
  { href: '/settings', label: 'Settings', icon: Settings2 },
];

const active = (path: string | null, href: string) => (href === '/' ? path === '/' || path?.startsWith('/n/') : path?.startsWith(href));

/** Opens the new notebook sheet from anywhere. */
export function openNewNotebook() { window.dispatchEvent(new Event('studylab:new')); }

export function Nav() {
  const path = usePathname();
  const due = useDueCount();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    const create = () => setOpen(true);
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('studylab:new', create);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('studylab:new', create); };
  }, []);
  return (
    <>
      <header className={cn('fixed inset-x-0 top-0 z-40 transition-all duration-300', scrolled ? 'border-b border-border/70 bg-background/80 backdrop-blur-xl' : 'border-b border-transparent')}>
        <nav className="mx-auto flex h-16 w-full max-w-[1120px] items-center gap-3 px-4 sm:px-6">
          <Logo />
          <div className="mx-auto hidden items-center gap-1 rounded-full border border-border/80 bg-card p-1 shadow-[0_1px_2px_rgb(0_0_0/.04)] md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={cn('flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-colors', active(path, l.href) ? 'bg-foreground text-white' : 'text-muted-foreground hover:text-foreground')}>
                {l.label}
                {l.href === '/review' && due > 0 ? <span className={cn('rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums', active(path, l.href) ? 'bg-white text-foreground' : 'bg-foreground text-white')}>{due}</span> : null}
              </Link>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <Button variant="outline" size="sm" className="hidden md:inline-flex" onClick={() => setOpen(true)}><Plus /> New</Button>
            <Button asChild size="sm"><Link href="/review">{due ? `Review ${due}` : 'Review'}</Link></Button>
          </div>
        </nav>
      </header>

      {/* Phone tab bar with a raised add button, after the reference dashboard. */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Main">
        <div className="relative mx-auto max-w-md rounded-t-[28px] border-t border-border/80 bg-card/95 shadow-[0_-12px_40px_-24px_rgb(0_0_0/.35)] backdrop-blur-xl">
          <div className="grid grid-cols-5 items-end">
            {LINKS.slice(0, 2).map((l) => <Tab key={l.href} {...l} on={!!active(path, l.href)} badge={l.href === '/review' ? due : 0} />)}
            <div className="flex justify-center">
              <button onClick={() => setOpen(true)} aria-label="New notebook" className="-mt-7 mb-2 grid size-14 place-items-center rounded-full bg-foreground text-white shadow-[0_0_0_6px_var(--color-background),0_12px_24px_-8px_rgb(0_0_0/.5)] transition-transform active:scale-95">
                <Plus className="size-6" strokeWidth={2.4} />
              </button>
            </div>
            {LINKS.slice(2).map((l) => <Tab key={l.href} {...l} on={!!active(path, l.href)} badge={0} />)}
          </div>
        </div>
      </nav>
      <NewNotebook open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Tab({ href, label, icon: Icon, on, badge }: { href: string; label: string; icon: typeof House; on: boolean; badge: number }) {
  return (
    <Link href={href} className={cn('relative flex flex-col items-center gap-1 pt-3 pb-2.5 text-[10.5px] font-medium', on ? 'text-foreground' : 'text-muted-foreground')}>
      <Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.7} />
      {label}
      {on ? <span className="absolute top-1 size-1 rounded-full bg-foreground" /> : null}
      {badge > 0 ? <span className="absolute top-1.5 left-1/2 ml-2 rounded-full bg-foreground px-1.5 text-[10px] font-semibold text-white tabular-nums">{badge}</span> : null}
    </Link>
  );
}
