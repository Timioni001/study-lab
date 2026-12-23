'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Globe } from 'lucide-react';
import { AUTHOR } from '@/lib/site';
import { Logo } from './Logo';

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" /></svg>;
}

function GithubIcon(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" /></svg>;
}

function LinkedinIcon(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.83v1.54h.06c.53-1.01 1.84-2.08 3.79-2.08 4.05 0 4.8 2.67 4.8 6.13V21h-4v-5.07c0-1.21-.02-2.77-1.69-2.77-1.69 0-1.95 1.32-1.95 2.68V21h-4V9.75Z" /></svg>;
}

const SOCIAL = [
  { label: 'X', sub: AUTHOR.handle, href: AUTHOR.x, icon: XIcon },
  { label: 'GitHub', sub: 'Timioni001', href: AUTHOR.github, icon: GithubIcon },
  { label: 'LinkedIn', sub: 'Connect', href: AUTHOR.linkedin, icon: LinkedinIcon },
  { label: 'Portfolio', sub: 'Selected work', href: AUTHOR.portfolio, icon: Globe },
].filter((s) => s.href);

export function Footer() {
  // A review session is a focus screen. The footer would sit right under the grade buttons.
  if (usePathname()?.startsWith('/review')) return null;
  return (
    <footer className="mx-auto w-full max-w-[1120px] px-4 pb-28 sm:px-6 md:pb-10">
      <div className="scan rounded-[32px] p-6 sm:p-10">
        <div className="grid gap-10 md:grid-cols-[1.2fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-5 max-w-sm font-display text-[26px] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[32px]">Recall it. Space it. Mix it. Test it days later.</p>
            <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-white/60">Study Lab is free and open source. Your notebooks stay in your browser.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-[14px] sm:grid-cols-3 md:grid-cols-2">
            <div>
              <p className="text-[12px] text-white/45">App</p>
              <ul className="mt-3 space-y-2.5">
                <li><Link className="text-white/85 hover:text-white" href="/">Library</Link></li>
                <li><Link className="text-white/85 hover:text-white" href="/review">Review</Link></li>
                <li><Link className="text-white/85 hover:text-white" href="/plan">Plan</Link></li>
                <li><Link className="text-white/85 hover:text-white" href="/progress">Progress</Link></li>
                <li><Link className="text-white/85 hover:text-white" href="/method">The method</Link></li>
                <li><a className="inline-flex items-center gap-1 text-white/85 hover:text-white" href={AUTHOR.repo} target="_blank" rel="noreferrer">Source code <ArrowUpRight className="size-3.5" /></a></li>
              </ul>
            </div>
            <div>
              <p className="text-[12px] text-white/45">Made by {AUTHOR.name}</p>
              <ul className="mt-3 space-y-2.5">
                {SOCIAL.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-2.5 text-white/85 hover:text-white">
                      <span className="grid size-8 place-items-center rounded-full border border-white/15 bg-white/5 transition-colors group-hover:bg-white group-hover:text-black"><s.icon className="size-3.5" /></span>
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-5 text-[12.5px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Study Lab. MIT licence.</span>
          <span>Built on the guide How to learn any skill faster and forget less.</span>
        </div>
      </div>
    </footer>
  );
}
