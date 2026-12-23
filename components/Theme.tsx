'use client';
import { useEffect, useState } from 'react';
import { applyTheme, getTheme, setTheme, type Theme } from '@/lib/theme';
import { Choice } from './ui';

/** Follows the device when it switches between light and dark. */
export function ThemeSync() {
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    applyTheme();
    m.addEventListener('change', applyTheme);
    return () => m.removeEventListener('change', applyTheme);
  }, []);
  return null;
}

export function ThemePicker() {
  const [t, set] = useState<Theme>('system');
  useEffect(() => {
    const read = () => set(getTheme());
    read();
    window.addEventListener('studylab:theme', read);
    return () => window.removeEventListener('studylab:theme', read);
  }, []);
  return <Choice label="Theme" value={t} onChange={setTheme} options={[['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']]} />;
}
