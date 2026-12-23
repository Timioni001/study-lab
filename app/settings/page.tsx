'use client';
import { useEffect, useRef, useState } from 'react';
import { Download, KeyRound, Upload } from 'lucide-react';
import { Button, Card, Eyebrow, Pill } from '@/components/ui';
import { toast } from '@/components/Toast';
import { useSettings } from '@/components/hooks';
import { ThemePicker } from '@/components/Theme';
import { download } from '@/lib/download';
import { exportAll, importAll, saveSettings, wipe, type Backup } from '@/lib/store';
import { serverStatus } from '@/lib/ai';

export default function SettingsPage() {
  const s = useSettings();
  const [server, setServer] = useState<{ ai: boolean; provider: string | null } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { serverStatus().then(setServer); }, []);
  if (!s) return <div className="skeleton h-80 rounded-[32px]" />;
  const userKey = Boolean(s.geminiKey || s.groqKey);

  return (
    <div className="rise mx-auto max-w-2xl space-y-4">
      <h1 className="text-[38px] font-semibold tracking-[-0.05em]">Settings</h1>

      <Card className="p-6">
        <Eyebrow>Theme</Eyebrow>
        <div className="mt-4"><ThemePicker /></div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center justify-between gap-3">
          <Eyebrow>AI generator</Eyebrow>
          {userKey ? <Pill tone="ok">Your key</Pill> : !server ? <Pill>Checking</Pill> : server.ai ? <Pill tone="ok">On ({server.provider})</Pill> : <Pill>Built-in only</Pill>}
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-mist">
          {!server && !userKey
            ? 'Checking whether this site has an AI key.'
            : server?.ai && !userKey
            ? 'This site has an AI key, so study guides, cards and grading use AI. You can still add your own key below.'
            : 'Without a key, Study Lab uses a built-in generator that runs in your browser. It works, but AI cards and guides are much better. A free key takes a minute to get.'}
        </p>
        <form className="mt-4 space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          await saveSettings({ ...s, geminiKey: String(f.get('gemini') || '').trim() || undefined, groqKey: String(f.get('groq') || '').trim() || undefined });
          toast('Saved.', 'ok');
        }}>
          <label className="block text-[13px] text-mist">
            Gemini key, free from <a className="text-ink underline underline-offset-2" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>
            <span className="mt-1 flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 focus-within:border-ink/40"><KeyRound className="size-4 text-fog" /><input name="gemini" type="password" autoComplete="off" defaultValue={s.geminiKey} placeholder="AIza..." className="w-full bg-transparent text-[14px] text-ink outline-none" /></span>
          </label>
          <label className="block text-[13px] text-mist">
            Or a Groq key, free from <a className="text-ink underline underline-offset-2" href="https://console.groq.com/keys" target="_blank" rel="noreferrer">GroqCloud</a>
            <span className="mt-1 flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 focus-within:border-ink/40"><KeyRound className="size-4 text-fog" /><input name="groq" type="password" autoComplete="off" defaultValue={s.groqKey} placeholder="gsk_..." className="w-full bg-transparent text-[14px] text-ink outline-none" /></span>
          </label>
          <p className="text-[12.5px] text-fog">Your key is stored in this browser only. It is sent with each AI request and is never saved on the server.</p>
          <div className="flex justify-end"><Button type="submit">Save keys</Button></div>
        </form>
      </Card>

      <Card className="p-6">
        <Eyebrow>Daily new cards</Eyebrow>
        <p className="mt-2 text-[14px] text-mist">How many new cards you start each day, across all notebooks. Fewer, spread across days, beats many in one sitting. Practice can go past it.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[10, 20, 30, 50].map((n) => (
            <button key={n} onClick={() => saveSettings({ ...s, newPerDay: n })} className={s.newPerDay === n ? 'rounded-full bg-ink px-4 py-2 text-[14px] text-background' : 'rounded-full bg-surface-2 px-4 py-2 text-[14px] text-mist'}>{n}</button>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <Eyebrow>How much to remember</Eyebrow>
        <p className="mt-2 text-[14px] text-mist">The share of cards you want to still know when they come back. Higher means more reviews with shorter gaps. 90% suits most people.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[0.8, 0.85, 0.9, 0.95].map((r) => (
            <button key={r} onClick={() => saveSettings({ ...s, retention: r })} className={(s.retention ?? 0.9) === r ? 'rounded-full bg-ink px-4 py-2 text-[14px] text-background' : 'rounded-full bg-surface-2 px-4 py-2 text-[14px] text-mist'}>{Math.round(r * 100)}%</button>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <Eyebrow>Your data</Eyebrow>
        <p className="mt-2 text-[14px] text-mist">Everything lives in this browser. Back it up, or move it to another device. A backup holds notebooks, cards, notes, tests and history, but not your AI keys. Importing replaces notebooks that are already here with the copies in the file.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="line" onClick={async () => {
            download(`study-lab-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll()), 'application/json');
          }}><Download className="size-4" /> Export backup</Button>
          <Button variant="line" onClick={() => file.current?.click()}><Upload className="size-4" /> Import backup</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 200 * 1024 * 1024) { toast('That backup is over 200 MB.', 'warn'); e.target.value = ''; return; }
            try { const n = await importAll(JSON.parse(await f.text()) as Backup); toast(`Imported ${n} notebook${n === 1 ? '' : 's'}.`, 'ok'); }
            catch (err) { toast(err instanceof Error ? err.message : 'That file could not be read.', 'warn'); }
            e.target.value = '';
          }} />
          <Button variant="ghost" className="!text-foreground" onClick={async () => { if (confirm('Delete every notebook, card, note and review? This cannot be undone.')) { await wipe(); toast('Everything was deleted.', 'ok'); } }}>Delete everything</Button>
        </div>
      </Card>

      <p className="px-1 pt-2 text-[12.5px] text-fog">Study Lab is open source. Built on the guide by <a className="underline underline-offset-2" href="https://x.com/0x_TIMii" target="_blank" rel="noreferrer">@0x_TIMii</a>.</p>
    </div>
  );
}
