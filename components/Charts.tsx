'use client';
// Single series charts in the app's one ink colour. Each has a readout for the bar under the pointer
// or focus, and a table with the same numbers.
import { useState } from 'react';
import { clsx } from 'clsx';
import type { HeatDay } from '@/lib/stats';

export interface Bar { label: string; value: number | null; text: string; tick?: string }

const prettyDay = (day: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, o);
};
export { prettyDay };

/** Upright bars on one scale from 0 to max. mark draws a reference line, for example a target. */
export function Bars({ bars, max, mark, axis, summary, name }: { bars: Bar[]; max: number; mark?: { value: number; label: string }; axis: (v: number) => string; summary: string; name: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(max, 1e-9);
  return (
    <div>
      <p className="min-h-5 text-[13px] text-muted-foreground tabular-nums" aria-live="off">{at === null ? summary : `${bars[at].label}: ${bars[at].text}`}</p>
      <div className="mt-3 flex gap-2">
        <div className="relative h-[150px] w-9 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
          {[1, 0.5, 0].map((f) => <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>{axis(top * f)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-[150px]" onPointerLeave={() => setAt(null)}>
            {[0, 50, 100].map((t) => <div key={t} className="absolute inset-x-0 h-px bg-border" style={{ top: `${t}%` }} />)}
            <div className="absolute inset-0 flex">
              {bars.map((b, i) => (
                <button key={i} type="button" tabIndex={-1} aria-hidden onPointerEnter={() => setAt(i)} onClick={() => setAt(i)} className="relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center px-px">
                  {b.value ? <span className={clsx('w-full max-w-6 rounded-t-[4px] bg-foreground transition-opacity', at !== null && at !== i && 'opacity-35')} style={{ height: `max(2px, ${Math.min(1, b.value / top) * 100}%)` }} /> : null}
                </button>
              ))}
            </div>
            {mark ? (
              <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-foreground/45 ring-1 ring-card" style={{ top: `${(1 - mark.value / top) * 100}%` }}>
                <span className="absolute -top-5 right-0 rounded bg-card px-1 text-[11px] text-muted-foreground">{mark.label}</span>
              </div>
            ) : null}
          </div>
          <div className="mt-2 flex h-4 text-[11px] text-muted-foreground">
            {bars.map((b, i) => <span key={i} className="relative min-w-0 flex-1">{b.tick ? <span className={clsx('absolute whitespace-nowrap', i > bars.length * 0.85 ? 'right-0' : 'left-0')}>{b.tick}</span> : null}</span>)}
          </div>
        </div>
      </div>
      <Table name={name} rows={bars.map((b) => [b.label, b.text])} />
    </div>
  );
}

export function Table({ rows, name }: { rows: [string, string][]; name: string }) {
  return (
    <details className="mt-3 text-[13px]">
      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
      <div className="mt-2 max-h-56 overflow-y-auto" tabIndex={0} role="region" aria-label={name}>
        <table className="w-full"><caption className="sr-only">{name}</caption><tbody>{rows.map(([a, b], i) => <tr key={i} className="border-t border-border"><th scope="row" className="py-1.5 text-left font-normal">{a}</th><td className="py-1.5 text-right text-muted-foreground tabular-nums">{b}</td></tr>)}</tbody></table>
      </div>
    </details>
  );
}

const LEVEL = ['bg-surface-3/70', 'bg-foreground/30', 'bg-foreground/50', 'bg-foreground/75', 'bg-foreground'];

export function Heatmap({ weeks }: { weeks: HeatDay[][] }) {
  const [on, setOn] = useState<HeatDay | null>(null);
  const days = weeks.flat();
  const active = days.filter((d) => d.n);
  const total = active.reduce((a, d) => a + d.n, 0);
  return (
    <div>
      <p className="min-h-5 text-[13px] text-muted-foreground tabular-nums">{on ? `${prettyDay(on.day)}: ${on.n} answer${on.n === 1 ? '' : 's'}` : `${total.toLocaleString()} answers on ${active.length} day${active.length === 1 ? '' : 's'}`}</p>
      <div className="mt-3 flex gap-[3px]" onPointerLeave={() => setOn(null)} role="img" aria-label={`Answers per day over ${weeks.length} weeks. ${total} answers on ${active.length} days.`}>
        {weeks.map((w) => (
          <div key={w[0].day} className="flex min-w-0 flex-1 flex-col gap-[3px]">
            {w.map((d) => <span key={d.day} onPointerEnter={() => setOn(d)} onClick={() => setOn(d)} className={clsx('aspect-square w-full rounded-[3px]', LEVEL[d.level], on?.day === d.day && 'ring-2 ring-foreground ring-offset-1 ring-offset-card')} />)}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[11.5px] text-muted-foreground">
        <span>{prettyDay(days[0].day, { month: 'short', year: 'numeric' })} to today</span>
        <span className="flex items-center gap-1">Less {LEVEL.map((l) => <span key={l} className={clsx('size-2.5 rounded-[3px]', l)} />)} More</span>
      </div>
      <Table name="Answers per day" rows={active.length ? [...active].reverse().map((d) => [prettyDay(d.day), String(d.n)]) : [['No answers yet', '0']]} />
    </div>
  );
}

/** Sideways bars with the count written at the end of each row. */
export function Rows({ rows }: { rows: { label: string; note?: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <dl className="space-y-3">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[112px_1fr] items-center gap-3 text-[13.5px]">
          <dt>{r.label}{r.note ? <span className="block text-[11.5px] text-muted-foreground">{r.note}</span> : null}</dt>
          <dd className="flex items-center gap-2"><span className="h-3 rounded-r-[4px] bg-foreground" style={{ width: r.value ? `max(3px, ${(r.value / max) * 82}%)` : 0 }} /><span className="tabular-nums">{r.value}</span></dd>
        </div>
      ))}
    </dl>
  );
}
