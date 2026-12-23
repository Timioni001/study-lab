// Light, dark, or whatever the device uses. Kept in localStorage so the page can apply it before it paints.
export type Theme = 'system' | 'light' | 'dark';
const KEY = 'studylab:theme';

/** Runs in the document head, before anything is drawn. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('${KEY}');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light'}catch(e){}})()`;

export function getTheme(): Theme {
  try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; }
}

export function applyTheme(): void {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function setTheme(t: Theme): void {
  try { localStorage.setItem(KEY, t); } catch { /* private mode: applies until the page closes */ }
  applyTheme();
  window.dispatchEvent(new Event('studylab:theme'));
}
