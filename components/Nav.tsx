'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { BookOpen, House, Layers, Settings2 } from 'lucide-react';
import { Logo } from './Logo';
import { useDueCount } from './hooks';

const LINKS = [
  { href: '/', label: 'Library', icon: House },
  { href: '/review', label: 'Review', icon: Layers },
  { href: '/method', label: 'Method', icon: BookOpen },
  { href: '/settings', label: 'Settings', icon: Settings2 },
];

const active = (path: string | null, href: string) => (href === '/' ? path === '/' || path?.startsWith('/n/') : path?.startsWith(href));

export function Nav() {
  const path = usePathname();
  const due = useDueCount();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 16);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3">
        <nav className={clsx('pointer-events-auto flex w-full max-w-[1120px] items-center gap-2 rounded-full border px-2.5 py-2 transition-all duration-500',
          scrolled ? 'border-line bg-surface/80 shadow-[0_10px_40px_-16px_rgba(11,11,12,.25)] backdrop-blur-xl' : 'border-transparent bg-transparent')}>
          <Logo className="pl-1.5 pr-2" />
          <div className="mx-auto hidden items-center gap-1 rounded-full bg-surface-2/80 p-1 md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={clsx('relative rounded-full px-4 py-1.5 text-[13.5px] transition-colors', active(path, l.href) ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(11,11,12,.08)]' : 'text-mist hover:text-ink')}>
                {l.label}
                {l.href === '/review' && due > 0 ? <span className="ml-1.5 rounded-full bg-accent px-1.5 py-px text-[10.5px] font-semibold text-white tabular-nums">{due}</span> : null}
              </Link>
            ))}
          </div>
          <Link href="/review" className="btn-ink ml-auto hidden items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium transition-transform hover:scale-[1.03] active:scale-[.98] md:flex">
            Start review <span aria-hidden>›</span>
          </Link>
          <Link href="/review" className="btn-ink ml-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium md:hidden">
            Review{due > 0 ? <span className="tabular-nums opacity-80">· {due}</span> : null}
          </Link>
        </nav>
      </header>
      {/* Phone tab bar. */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 backdrop-blur-xl md:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {LINKS.map((l) => {
            const on = active(path, l.href);
            const Icon = l.icon;
            return (
              <Link key={l.href} href={l.href} className={clsx('relative flex flex-col items-center gap-1 py-2.5 text-[11px]', on ? 'text-ink' : 'text-fog')}>
                <Icon className="size-[22px]" strokeWidth={on ? 2.1 : 1.6} />
                {l.label}
                {l.href === '/review' && due > 0 ? <span className="absolute top-1.5 left-1/2 ml-2 rounded-full bg-accent px-1.5 text-[10px] font-semibold text-white tabular-nums">{due}</span> : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
