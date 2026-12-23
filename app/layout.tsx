import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { Nav } from '@/components/Nav';
import { Toaster } from '@/components/Toast';
import { Footer } from '@/components/Footer';
import { Offline } from '@/components/Offline';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeSync } from '@/components/Theme';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Study Lab: learn faster and forget less', template: '%s · Study Lab' },
  description: 'Drop in a PDF or your notes. Study Lab turns them into flashcards, study guides and practice tests, then schedules reviews the way the research says works: recall first, spaced gaps, mixed practice.',
  applicationName: 'Study Lab',
  openGraph: { type: 'website', siteName: 'Study Lab', title: 'Study Lab: learn faster and forget less', description: 'PDFs and notes in. Flashcards, study guides, practice tests and spaced reviews out.' },
  twitter: { card: 'summary_large_image', creator: '@0x_TIMii' },
  appleWebApp: { capable: true, title: 'Study Lab', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f3f3f3' }, { media: '(prefers-color-scheme: dark)', color: '#0e0e0e' }], width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className="min-h-dvh overflow-x-clip">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-[14px] focus:text-background">Skip to content</a>
        <TooltipProvider delayDuration={200}>
          <Nav />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1120px] px-4 pt-20 pb-32 outline-none sm:px-6 sm:pt-24 md:pb-16">{children}</main>
          <Footer />
          <Toaster />
          <Offline />
          <ThemeSync />
        </TooltipProvider>
      </body>
    </html>
  );
}
