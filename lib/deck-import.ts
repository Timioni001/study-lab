// Bring cards in from Anki (.apkg, .colpkg) or a spreadsheet (CSV, TSV, Anki's text export).
// Everything runs in the browser. The deck never leaves the device.
import type { CardType, Srs } from './types.ts';
import { addDays, newSrs, today } from './srs.ts';

export interface ImportedCard { front: string; back: string; type: CardType; topic?: string; srs?: Srs }
export interface ImportResult { title: string; cards: ImportedCard[]; skipped: number }

export const IMPORT_ACCEPT = '.apkg,.colpkg,.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain';
const MAX_BYTES = 200 * 1024 * 1024;
const MAX_CARDS = 20000;

export async function importDeckFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_BYTES) throw new Error('That file is over 200 MB. Export the deck without media and try again.');
  const name = file.name.replace(/\.(apkg|colpkg|csv|tsv|txt)$/i, '').trim() || 'Imported deck';
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.apkg') || lower.endsWith('.colpkg')) {
    const r = await fromApkg(new Uint8Array(await file.arrayBuffer()));
    return { title: r.deck ?? name, cards: r.cards, skipped: r.skipped };
  }
  return { title: name, ...fromText(await file.text()) };
}

// ---------- text ----------

function decode(html: string): string {
  if (typeof document === 'undefined') return html;
  const t = document.createElement('textarea');
  t.innerHTML = html;
  return t.value;
}

/** Anki fields are HTML. Keep the words and line breaks, drop media and markup. */
export function plain(html: string): string {
  const s = html
    .replace(/\[sound:[^\]]*\]/g, '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr|h\d)>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  return decode(s).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

const CLOZE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;

/** One card per cloze number, the way Anki does it. */
export function clozeCards(text: string, extra: string): ImportedCard[] {
  const nums = [...new Set([...text.matchAll(CLOZE)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  return nums.map((n) => {
    const answers: string[] = [];
    const front = text.replace(CLOZE, (_m, num, ans, hint) => {
      if (Number(num) !== n) return ans;
      answers.push(plain(ans));
      return hint ? `_____ (${plain(hint)})` : '_____';
    });
    const back = answers.join(', ') + (extra ? `\n${plain(extra)}` : '');
    return { front: `Fill the gap: ${plain(front)}`, back, type: 'cloze' as const };
  });
}

function fromNote(fields: string[], tags: string): ImportedCard[] {
  const topic = tags.trim().split(/\s+/).find(Boolean)?.replace(/_/g, ' ').replace(/::/g, ' / ');
  const withTopic = (c: ImportedCard) => (topic ? { ...c, topic } : c);
  const clozeField = fields.findIndex((f) => /\{\{c\d+::/.test(f));
  if (clozeField >= 0) return clozeCards(fields[clozeField], fields.filter((_, i) => i !== clozeField).join('\n')).map(withTopic);
  const front = plain(fields[0] ?? '');
  const back = plain(fields.slice(1).find((f) => plain(f)) ?? '');
  return front && back ? [withTopic({ front, back, type: 'qa' })] : [];
}

/** Split CSV or TSV, with quotes. */
export function parseDelimited(text: string): string[][] {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/);
  let sep = '\t';
  const sepLine = lines.find((l) => l.startsWith('#separator:'));
  if (sepLine) {
    const v = sepLine.slice(11).trim().toLowerCase();
    sep = ({ tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' } as Record<string, string>)[v] ?? (v[0] ?? '\t');
  } else {
    const sample = lines.filter((l) => l && !l.startsWith('#')).slice(0, 20).join('\n');
    const count = (c: string) => sample.split(c).length;
    sep = ['\t', ',', ';'].sort((a, b) => count(b) - count(a))[0];
  }
  const body = lines.filter((l) => !l.startsWith('#')).join('\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

export function fromText(text: string): { cards: ImportedCard[]; skipped: number } {
  const rows = parseDelimited(text);
  if (rows.length && /^(front|question|term)$/i.test(rows[0][0]?.trim() ?? '') && /^(back|answer|definition)$/i.test(rows[0][1]?.trim() ?? '')) rows.shift();
  const cards: ImportedCard[] = [];
  let skipped = 0;
  for (const r of rows) {
    const made = fromNote(r.slice(0, 2), r[2] ?? '');
    if (made.length) cards.push(...made); else skipped++;
    if (cards.length >= MAX_CARDS) break;
  }
  return { cards, skipped };
}

// ---------- .apkg ----------

interface AnkiCard { did?: number; nid: number; ord: number; type: number; queue: number; due: number; ivl: number; factor: number; reps: number; lapses: number }

export async function fromApkg(bytes: Uint8Array, wasm = '/sql-wasm.wasm'): Promise<{ cards: ImportedCard[]; skipped: number; deck?: string }> {
  const { unzipSync } = await import('fflate');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => /^collection\.anki2(1b?)?$/.test(f.name) });
  } catch {
    throw new Error('That file is not a readable Anki deck.');
  }
  let db = files['collection.anki21b'];
  if (db) {
    const { decompress } = await import('fzstd');
    db = decompress(db);
  } else db = files['collection.anki21'] ?? files['collection.anki2'];
  if (!db) throw new Error('No cards found in that Anki file.');

  const initSqlJs = (await import('sql.js')).default;
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const d = new SQL.Database(db);
  try {
    const rows = <T,>(sql: string): T[] => {
      const r = d.exec(sql)[0];
      if (!r) return [];
      return r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i]])) as T);
    };
    const crt = Number(rows<{ crt: number }>('select crt from col')[0]?.crt ?? 0);
    const notes = rows<{ id: number; flds: string; tags: string }>('select id, flds, tags from notes');
    const cardRows = rows<AnkiCard>('select nid, ord, type, queue, due, ivl, factor, reps, lapses from cards');
    const byNote = new Map<number, AnkiCard[]>();
    for (const c of cardRows) byNote.set(c.nid, [...(byNote.get(c.nid) ?? []), c]);
    if (notes.length === 1 && /please update to the latest anki/i.test(notes[0].flds)) throw new Error('This deck was made by a newer Anki. Export it again with "Support older Anki versions" ticked.');

    const out: ImportedCard[] = [];
    let skipped = 0;
    for (const n of notes) {
      const made = fromNote(n.flds.split('\x1f'), n.tags);
      if (!made.length) { skipped++; continue; }
      const ankiCards = (byNote.get(n.id) ?? []).sort((a, b) => a.ord - b.ord);
      // Cloze cards follow their number. Other notes keep the first card's progress.
      made.forEach((c, i) => {
        const a = c.type === 'cloze' ? ankiCards.find((x) => x.ord === i) : ankiCards[0];
        const srs = a && progress(a, crt);
        out.push(srs ? { ...c, srs } : c);
      });
      if (out.length >= MAX_CARDS) break;
    }
    return { cards: out.slice(0, MAX_CARDS), skipped, deck: deckName(d, rows) };
  } finally {
    d.close();
  }
}

/** The name of the deck most cards belong to, from either collection format. */
function deckName(_d: unknown, rows: <T>(sql: string) => T[]): string | undefined {
  try {
    const top = rows<{ did: number }>('select did from cards group by did order by count(*) desc limit 1')[0]?.did;
    if (top == null) return undefined;
    let name: string | undefined;
    try { name = rows<{ name: string }>(`select name from decks where id = ${Number(top)}`)[0]?.name; } catch { /* older format */ }
    if (!name) {
      const json = rows<{ decks: string }>('select decks from col')[0]?.decks;
      name = json ? JSON.parse(json)?.[String(top)]?.name : undefined;
    }
    name = name?.split(/\x1f|::/).pop()?.trim();
    return name && name !== 'Default' ? name.slice(0, 120) : undefined;
  } catch {
    return undefined;
  }
}

/** Carry over review progress. Cards Anki was still teaching start fresh here. */
function progress(a: AnkiCard, crt: number): Srs | undefined {
  if (a.type !== 2 || a.ivl <= 0) return undefined;
  const due = crt ? today(new Date((crt + a.due * 86400) * 1000)) : addDays(today(), a.ivl);
  const ef = a.factor ? Math.min(5, Math.max(1.3, a.factor / 1000)) : 2.5;
  return { ...newSrs(), state: 'review', interval: a.ivl, ef, reps: a.reps, lapses: a.lapses, due };
}
