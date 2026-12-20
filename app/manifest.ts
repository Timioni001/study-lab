import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Study Lab',
    short_name: 'Study Lab',
    description: 'Flashcards, study guides and practice tests from your PDFs and notes, with reviews spaced the way the research says works.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f3f3f3',
    theme_color: '#f3f3f3',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Review due cards', url: '/review', icons: [{ src: '/icon-192.png', sizes: '192x192' }] }],
  };
}
