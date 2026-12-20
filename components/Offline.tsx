'use client';
import { useEffect } from 'react';

/** Registers the offline worker in production. */
export function Offline() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`).catch(() => {});
  }, []);
  return null;
}
