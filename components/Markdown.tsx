import { Fragment, type ReactNode } from 'react';

// A small Markdown reader for notes. It builds React elements, never HTML, so a note cannot run code.
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((p, i) => {
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) return <code key={i} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">{p.slice(1, -1)}</code>;
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.length > 2 && p.startsWith('*') && p.endsWith('*')) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

const BULLET = /^\s*[-*+]\s+/, NUMBER = /^\s*\d+[.)]\s+/, HEAD = /^(#{1,4})\s+/, QUOTE = /^>\s?/, FENCE = /^```/;
const special = (l: string) => [BULLET, NUMBER, HEAD, QUOTE, FENCE].some((r) => r.test(l));

export function Markdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const out: ReactNode[] = [];
  let i = 0;
  const take = (r: RegExp) => { const got: string[] = []; while (i < lines.length && r.test(lines[i])) got.push(lines[i++].replace(r, '')); return got; };
  while (i < lines.length) {
    const l = lines[i], key = i;
    if (!l.trim()) { i++; continue; }
    const h = l.match(HEAD);
    if (h) { out.push(<h4 key={key} className={`pt-2 font-display font-semibold tracking-[-0.025em] ${['text-[24px]', 'text-[20px]', 'text-[17px]', 'text-[15px]'][h[1].length - 1]}`}>{inline(l.replace(HEAD, ''))}</h4>); i++; }
    else if (FENCE.test(l)) {
      const code: string[] = [];
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push(<pre key={key} className="overflow-x-auto rounded-2xl bg-muted p-4 font-mono text-[13px]">{code.join('\n')}</pre>);
    }
    else if (BULLET.test(l)) out.push(<ul key={key} className="list-disc space-y-1 pl-5">{take(BULLET).map((x, j) => <li key={j}>{inline(x)}</li>)}</ul>);
    else if (NUMBER.test(l)) out.push(<ol key={key} className="list-decimal space-y-1 pl-5">{take(NUMBER).map((x, j) => <li key={j}>{inline(x)}</li>)}</ol>);
    else if (QUOTE.test(l)) out.push(<blockquote key={key} className="border-l-2 border-line-2 pl-4 text-mist">{inline(take(QUOTE).join(' '))}</blockquote>);
    else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && !special(lines[i])) para.push(lines[i++]);
      out.push(<p key={key} className="whitespace-pre-line">{inline(para.join('\n'))}</p>);
    }
  }
  return <div className="space-y-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]">{out}</div>;
}
