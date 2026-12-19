import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { Nav } from '@/components/Nav';
import { Toaster } from '@/components/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Study Lab: learn faster and forget less', template: '%s · Study Lab' },
  description: 'Drop in a PDF or your notes. Study Lab turns them into flashcards, study guides and practice tests, then schedules reviews the way the research says works: recall first, spaced gaps, mixed practice.',
  applicationName: 'Study Lab',
  openGraph: { type: 'website', siteName: 'Study Lab', title: 'Study Lab: learn faster and forget less', description: 'PDFs and notes in. Flashcards, study guides, practice tests and spaced reviews out.' },
  twitter: { card: 'summary_large_image', creator: '@0x_TIMii' },
  appleWebApp: { capable: true, title: 'Study Lab', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#f4f3ef', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh overflow-x-clip">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-[14px] focus:text-canvas">Skip to content</a>
        <Nav />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1120px] px-4 pt-24 pb-32 outline-none sm:px-6 md:pb-20">{children}</main>
        <Toaster />
      </body>
    </html>
  );
}
