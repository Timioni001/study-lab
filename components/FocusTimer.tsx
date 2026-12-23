'use client';
import { useEffect, useState } from 'react';
import { Pause, Play, Square, Timer } from 'lucide-react';
import { addFocus } from '@/lib/store';
import { today } from '@/lib/srs';
import { Button, Choice, Ring, Sheet } from './ui';
import { useFocusLog } from './hooks';
import { toast } from './Toast';

// The running timer lives in localStorage, so it survives a reload and moves with you between pages.
const KEY = 'studylab:focus';
interface Run { id: string; phase: 'focus' | 'break'; minutes: number; rest: number; endsAt: number; left?: number }
const PLANS = [[15, '15 min'], [25, '25 min'], [50, '50 min']] as const;
const REST: Record<number, number> = { 15: 3, 25: 5, 50: 10 };

function read(): Run | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null;
    return r && typeof r.endsAt === 'number' && r.minutes > 0 ? r : null;
  } catch { return null; }
}
function write(r: Run | null) {
  try { if (r) localStorage.setItem(KEY, JSON.stringify(r)); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function FocusTimer({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [plan, setPlan] = useState<number>(25);
  const log = useFocusLog() ?? [];
  const doneToday = log.filter((f) => today(new Date(f.at)) === today());

  const save = (r: Run | null) => { write(r); setRun(r); setNow(Date.now()); };

  useEffect(() => {
    const show = () => setOpen(true);
    const tick = () => {
      const r = read();
      const t = Date.now();
      setNow(t);
      if (r && r.left === undefined && t >= r.endsAt) {
        if (r.phase === 'focus') {
          void addFocus({ id: r.id, at: r.endsAt, minutes: r.minutes });
          const next: Run = { ...r, phase: 'break', endsAt: r.endsAt + r.rest * 60000 };
          write(next); setRun(next);
          toast(`${r.minutes} minutes done. Take ${r.rest} minutes off, away from the screen if you can.`, 'ok');
        } else {
          write(null); setRun(null);
          toast('Break over. Ready for another round?');
        }
      } else setRun(r);
    };
    tick();
    const id = setInterval(tick, 1000);
    window.addEventListener('studylab:focus', show);
    return () => { clearInterval(id); window.removeEventListener('studylab:focus', show); };
  }, []);

  const left = run ? run.left ?? run.endsAt - now : 0;
  const length = run ? (run.phase === 'focus' ? run.minutes : run.rest) * 60000 : 1;
  return (
    <>
      <button onClick={() => setOpen(true)} className={className} aria-label={run ? `Focus timer, ${clock(left)} left` : 'Focus timer'}>
        {run ? <span className="px-2 text-[13px] font-semibold tabular-nums">{clock(left)}</span> : <Timer className="size-[18px]" />}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Focus timer" description="One block of work, then a real break. Finished blocks show up on your Progress page.">
        <div className="flex flex-col items-center gap-5 py-3">
          {run ? (
            <>
              <Ring value={1 - left / length} size={168} stroke={10} label={<span className="flex flex-col items-center"><span className="text-[38px] tracking-[-0.04em]">{clock(left)}</span><span className="font-sans text-[12px] font-normal text-muted-foreground">{run.left !== undefined ? 'Paused' : run.phase === 'focus' ? 'Focus' : 'Break'}</span></span>} />
              <div className="flex gap-2">
                {run.left === undefined
                  ? <Button variant="soft" onClick={() => save({ ...run, left: Math.max(0, run.endsAt - Date.now()) })}><Pause className="size-4" /> Pause</Button>
                  : <Button onClick={() => save({ ...run, endsAt: Date.now() + run.left!, left: undefined })}><Play className="size-4" /> Resume</Button>}
                <Button variant="ghost" onClick={() => save(null)}><Square className="size-4" /> {run.phase === 'focus' ? 'Stop' : 'Skip break'}</Button>
              </div>
            </>
          ) : (
            <>
              <Choice label="Length" value={plan} onChange={setPlan} options={PLANS} className="justify-center" />
              <Button size="lg" onClick={() => save({ id: String(Date.now()), phase: 'focus', minutes: plan, rest: REST[plan], endsAt: Date.now() + plan * 60000 })}><Play className="size-4" /> Start {plan} minutes</Button>
            </>
          )}
          <p className="text-[13px] text-muted-foreground">{doneToday.length ? `Today: ${doneToday.length} block${doneToday.length === 1 ? '' : 's'}, ${doneToday.reduce((a, f) => a + f.minutes, 0)} minutes` : 'No blocks finished today'}</p>
        </div>
      </Sheet>
    </>
  );
}
