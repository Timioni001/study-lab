'use client';
import { toast as sonner } from 'sonner';
export { Toaster } from './ui/sonner';

export function toast(text: string, tone: 'ok' | 'warn' | 'info' = 'info') {
  if (tone === 'warn') sonner.warning(text, { duration: 7000 });
  else if (tone === 'ok') sonner.success(text);
  else sonner(text);
}
