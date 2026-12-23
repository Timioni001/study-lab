// A generator that runs in the browser with no API key. It is plainer than the AI path but
// always works: key terms by frequency, cloze cards from the sentences that carry them,
// definitions from "X is Y" sentences, a study guide from the highest scoring sentences,
// and keyword retrieval for questions.
import type { Card, Concept, QuizItem, QuizKind, StudyGuide, Quiz } from './types.ts';

const STOP = new Set(`across among around toward towards another every still whose whom whether a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each either else even ever few for from further had has have having he her here hers herself him himself his how however i if in into is it its itself just least less let like made make many may me might more most much must my myself never no nor not now of off often on once one only or other others our ours ourselves out over own per put rather said same see seen she should since so some such than that the their theirs them themselves then there these they this those though through thus to too two under until up upon us use used uses using very via was we well were what when where whether which while who whom whose why will with within without would yet you your yours yourself also et al figure fig table page pages chapter section eg ie e g i e etc new first second third three four five six seven eight nine ten get got way ways called known within shown show shows`.split(/\s+/));

export function clean(text: string): string {
  return text
    .replace(/\u00ad/g, '')
    .replace(/(\w)-\n(\w)/g, '$1$2')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** True for a short line that reads like a heading: no end punctuation, a few words, text after it. */
function headingLike(l: string, prev: string, next: string): boolean {
  return l.length >= 3 && l.length <= 60 && /^[A-Z0-9]/.test(l) && !/[.,;:!?]$/.test(l) && l.split(' ').length <= 8
    && (!prev || /[.!?:"”)]$/.test(prev)) && /^[A-Z"“(]/.test(next) && next.length > 40 && (l.match(/\d/g)?.length ?? 0) < 4;
}

export function sentences(text: string): string[] {
  const lines = clean(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const flat = lines.filter((l, i) => !headingLike(l, lines[i - 1] ?? '', lines[i + 1] ?? '')).join(' ')
    // Protect decimals and common abbreviations so they do not end a sentence.
    .replace(/(\d)\.(\d)/g, '$1\u2024$2')
    .replace(/\b(et al|e\.g|i\.e|vs|Dr|Mr|Ms|Mrs|Prof|Fig|No|Vol|pp|cf)\./g, '$1\u2024');
  const parts = flat.match(/[^.!?]+(?:[.!?]+(?=\s+[A-Z0-9"“(]|$)|$)/g) ?? [flat];
  return parts
    .map((s) => s.trim().replace(/\u2024/g, '.'))
    .filter((s) => s.length >= 40 && s.length <= 320 && /[a-z]/.test(s) && (s.match(/\d/g)?.length ?? 0) < s.length / 4);
}

function words(s: string): string[] {
  return s.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [];
}

export interface Term { term: string; score: number }

// Everyday and academic words that are rarely the point of a text. They can still be key terms,
// but they need more evidence.
const COMMON = new Set(`able account act action actually add age ago agree air allow almost alone along already although always among amount another answer appear apply approach area areas argue around ask asked attempt available average away back bad base based basic become began begin behind believe benefit best better big bit body book books bring build business came care carry case cases cause certain change changes check child children choose city class clear close come common compared complete consider continue control cost could country course create cut data day days deal decide degree describe design detail develop did different difficult direct does done door down draw during early easy effect effects else end enough even every evidence example examples experience explain face fact facts fall family far feel few field fill find fine finish follow following food form found free full future game general give given goes good great group groups grow half hand happen hard head hear help high hold home hour hours idea ideas important include increase information instead interest issue items item keep kind know large last later lead learn learning least leave left less level life light likely line list little live long look looked lose lot low main major many matter mean means member might mind minute minutes model moment money month months more move name near need needs never next night number numbers offer often old open order part parts pass past pay people per perhaps person picture place plan play point points possible power present problem problems process produce program provide public put question questions quite rather reach read reading real reason receive record remember report result results return right role rule rules run same say second see seem sense set several short show side simple since single size small social some something sometimes sort sound source space speak specific stand start state step steps still story student students study studies such sure system take talk task tell term terms test tests than thing things think though thought three through time times today together told took top total toward true try turn type types under understand until upon use used useful usually value various view want way week weeks well went whole why wide word words work works world write year years young`.split(/\s+/));

const VERBISH = new Set('makes made make feels felt found said says shows showed gave gives give helps helped works worked comes came goes went takes took beat beats means meant rated learned learn read tested won lost asked named called added saved scored solved taught trained pooled reviewed predicted recalled found'.split(' '));

const DET = /^(?:a|an|the|this|that|these|those|its|their|his|her|our|your|my)\s+/i;

/** Terms the text itself defines: "X means Y", "is called X", ", called X,". */
function definedTerms(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const all = sentences(text);
  for (let i = 0; i < all.length; i++) {
    const s = all[i];
    const plain = s.replace(/[.!?]+$/, '');
    let m = plain.match(/^(.{6,90}?)\s+(?:is|are)\s+(?:called|known as|termed)\s+([A-Za-z][\w\s'-]{2,40})$/);
    if (m) { out.set(m[2].toLowerCase().trim(), plain); continue; }
    m = plain.match(/,\s*(?:called|known as|termed)\s+([A-Za-z][\w'-]{2,30}(?:\s[\w'-]{2,30}){0,2}),/i);
    if (m) { out.set(m[1].toLowerCase().trim(), plain); continue; }
    m = plain.match(/(?:This|It)\s+is\s+(?:called\s+)?(?:the\s+)?([a-z][\w'-]{2,30}(?:\s[\w'-]{2,30}){1,3})\s*(?:\(|$)/);
    if (m && !STOP.has(m[1].split(' ')[0])) { out.set(m[1].toLowerCase().trim(), `${all[i - 1] ?? ''} ${plain.replace(/\s*\([^)]*\)\s*$/, '')}`.trim()); continue; }
    m = plain.match(/^([A-Z][a-z'-]{2,30}(?:\s[a-z][\w'-]{2,30}){0,3})\s+(?:means|refers to|is defined as|describes)\s+(.{10,})$/);
    if (m && !STOP.has(m[1].toLowerCase()) && !COMMON.has(m[1].toLowerCase())) out.set(m[1].toLowerCase().trim(), plain);
  }
  return out;
}

/** Key terms: defined terms first, then repeated phrases, then distinctive single words. */
export function keyTerms(text: string, n = 24): Term[] {
  const sents = sentences(text);
  const defined = definedTerms(text);
  const freq = new Map<string, number>();
  const caps = new Map<string, number>();
  for (const s of sents) {
    const all = words(s);
    for (let i = 0; i < all.length; i++) {
      const w = all[i];
      if (!STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
      const b = all[i + 1];
      if (b && !STOP.has(w) && !STOP.has(b) && !VERBISH.has(w) && !VERBISH.has(b)) freq.set(`${w} ${b}`, (freq.get(`${w} ${b}`) ?? 0) + 1);
    }
    for (const m of s.slice(1).matchAll(/\b([A-Z][a-z]{2,}(?:[\s-][A-Z][a-z]{2,})?)\b/g)) {
      const k = m[1].toLowerCase();
      if (!STOP.has(k)) caps.set(k, (caps.get(k) ?? 0) + 1);
    }
  }
  const scored: Term[] = [];
  for (const [k, def] of defined) scored.push({ term: k, score: 100 + (freq.get(k) ?? 1) * 4 + def.length / 100 });
  for (const [k, f] of freq) {
    if (defined.has(k)) continue;
    const parts = k.split(' ');
    const bigram = parts.length > 1;
    if (f < 2) continue;
    const commonness = parts.filter((p) => COMMON.has(p)).length / parts.length;
    let score = f * (bigram ? 3 : 1) * (1 - commonness * 0.8);
    if (caps.get(k)) score *= 0.6; // Names of people and places are rarely what you are asked to learn.
    if (!bigram && k.length < 5) score *= 0.5;
    if (score > 0.5) scored.push({ term: k, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const out: Term[] = [];
  for (const t of scored) {
    if (out.some((o) => o.term === t.term || o.term.split(' ').includes(t.term) || t.term.split(' ').every((w) => o.term.includes(w)))) continue;
    out.push(t);
    if (out.length >= n) break;
  }
  return out;
}

function scoreSentences(sents: string[], terms: Term[]): { s: string; score: number; i: number }[] {
  const weight = new Map(terms.map((t) => [t.term, t.score]));
  return sents.map((s, i) => {
    const low = s.toLowerCase();
    let score = 0;
    for (const [t, w] of weight) if (low.includes(t)) score += w;
    return { s, i, score: score / Math.sqrt(Math.max(8, words(s).length)) };
  });
}

const DEF = /^([A-Za-z][\w'-]*(?:\s[\w'-]+){0,4}?)\s(?:is|are|refers to|means|describes|is defined as)\s(?:an?\s|the\s)?(.{12,240})$/;

function goodTerm(term: string): boolean {
  const ws = term.toLowerCase().split(/\s+/);
  if (ws.length > 4) return false;
  if (STOP.has(ws[0]) || STOP.has(ws[ws.length - 1])) return false;
  if (ws.some((w) => /^(it|this|that|which|who|what|there|they|he|she|we|you|means|is|are|was)$/.test(w))) return false;
  if (ws.length === 1 && COMMON.has(ws[0])) return false;
  return true;
}

export function definitions(text: string, limit = 16): Concept[] {
  const out: Concept[] = [];
  const seen = new Set<string>();
  const push = (term: string, definition: string) => {
    const key = term.toLowerCase();
    if (seen.has(key) || out.length >= limit) return;
    seen.add(key);
    out.push({ term: cap(term), definition: cap(definition.replace(/[.!?]*$/, '.')) });
  };
  for (const [term, sentence] of definedTerms(text)) push(term, sentence);
  for (const s of sentences(text)) {
    const m = s.replace(/[.!?]+$/, '').replace(DET, '').match(DEF);
    if (!m) continue;
    const term = m[1].trim();
    if (!goodTerm(term)) continue;
    push(term, `${term} ${s.slice(s.toLowerCase().indexOf(term.toLowerCase()) + term.length).trim()}`);
  }
  return out;
}

/** Headings: short lines with no end punctuation that start a block of text. */
export function headings(text: string): { heading: string; body: string }[] {
  const lines = clean(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const out: { heading: string; body: string[] }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const prev = lines[i - 1] ?? '';
    const next = lines[i + 1] ?? '';
    if (headingLike(l, prev, next)) out.push({ heading: l.replace(/^\d+[.)]?\s*/, ''), body: [] });
    else if (out.length) out[out.length - 1].body.push(l);
  }
  return out.filter((h) => h.body.join(' ').length > 120).map((h) => ({ heading: h.heading, body: h.body.join('\n') }));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function localGuide(text: string): StudyGuide {
  const sents = sentences(text);
  const terms = keyTerms(text, 30);
  const scored = scoreSentences(sents, terms);
  const ranked = [...scored].sort((a, b) => b.score - a.score);
  // Overview: how the text opens usually says what it is about.
  const overview = sents.slice(0, 4).join(' ');
  // Key points: stated rules and conclusions first, then the highest scoring sentences.
  const ruleLike = sents.filter((x) => /^(rule|in short|in summary|the key|the main|therefore|so,|overall)/i.test(x) || /\b(should|must|best|most important)\b/i.test(x));
  const keyPoints = [...new Set([...ruleLike, ...ranked.map((x) => x.s)])].slice(0, 10).map((x) => cap(x.replace(/^Rule:\s*/i, '')));
  const concepts: Concept[] = definitions(text, 14);
  for (const t of terms) {
    if (concepts.length >= 12) break;
    if (concepts.some((c) => c.term.toLowerCase().includes(t.term) || t.term.includes(c.term.toLowerCase()))) continue;
    if (!t.term.includes(' ') && t.score < 8) continue;
    const s = ranked.find((x) => x.s.toLowerCase().includes(t.term));
    if (s) concepts.push({ term: cap(t.term), definition: s.s });
  }
  let sections = headings(text).slice(0, 24).map((h) => {
    const local = sentences(h.body);
    const best = scoreSentences(local, terms).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.i - b.i);
    return { heading: h.heading, points: best.map((x) => x.s) };
  }).filter((x) => x.points.length);
  if (sections.length < 2) {
    const parts = Math.min(5, Math.max(2, Math.round(sents.length / 30)));
    const size = Math.ceil(sents.length / parts);
    sections = Array.from({ length: parts }, (_, p) => {
      const slice = scored.slice(p * size, (p + 1) * size);
      const best = [...slice].sort((a, b) => b.score - a.score).slice(0, 4).sort((a, b) => a.i - b.i);
      const topTerm = terms.find((t) => slice.some((x) => x.s.toLowerCase().includes(t.term)));
      return { heading: topTerm ? cap(topTerm.term) : `Part ${p + 1}`, points: best.map((x) => x.s) };
    }).filter((x) => x.points.length);
  }
  const why = concepts.slice(0, 6).map((c) => ({ q: `Why does ${c.term.toLowerCase()} matter here, and how does it link to what you already know?`, a: c.definition }));
  const confusions: { a: string; b: string; difference: string }[] = [];
  for (let i = 0; i + 1 < Math.min(concepts.length, 6); i += 2) {
    confusions.push({ a: concepts[i].term, b: concepts[i + 1].term, difference: 'Write one sentence on how these differ before you check the definitions.' });
  }
  return { overview, keyPoints, concepts, sections, why, confusions, createdAt: Date.now(), engine: 'local' };
}

function blank(sentence: string, term: string): string | null {
  const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  if (!re.test(sentence)) return null;
  return sentence.replace(re, '_____');
}

export type NewCard = Pick<Card, 'front' | 'back' | 'type' | 'topic'>;

export function localCards(text: string, n = 24): NewCard[] {
  const sents = sentences(text);
  const terms = keyTerms(text, 40).filter((t) => t.score > 2);
  const cards: NewCard[] = [];
  const defs = definitions(text, Math.ceil(n / 3));
  for (const d of defs) {
    const body = d.definition.replace(new RegExp(d.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '_____');
    cards.push({ front: `What is the term? ${body}`, back: d.term, type: 'qa', topic: d.term });
  }
  const used = new Set<number>();
  const ranked = scoreSentences(sents, terms).sort((a, b) => b.score - a.score);
  for (const t of terms) {
    if (cards.length >= n * 0.8) break;
    if (defs.some((d) => d.term.toLowerCase() === t.term)) continue;
    if (!t.term.includes(' ') && (COMMON.has(t.term) || t.score < 4)) continue;
    const hit = ranked.find((r) => !used.has(r.i) && r.s.toLowerCase().includes(t.term));
    if (!hit) continue;
    const front = blank(hit.s, t.term);
    if (!front || front.split(' ').length < 9) continue;
    used.add(hit.i);
    cards.push({ front: `Fill the gap: ${front}`, back: t.term, type: 'cloze', topic: cap(t.term) });
  }
  // Numbers are easy to check and easy to forget.
  for (const r of ranked) {
    if (cards.length >= n) break;
    if (used.has(r.i)) continue;
    const m = r.s.match(/\b(\d+(?:[.,]\d+)?\s?%|\d{2,}(?:,\d{3})*(?:\.\d+)?)/);
    if (!m || /^(19|20)\d\d$/.test(m[1])) continue;
    used.add(r.i);
    cards.push({ front: `Fill the gap: ${r.s.replace(m[1], '_____')}`, back: m[1], type: 'cloze', topic: 'Numbers' });
  }
  for (const d of defs.slice(0, 3)) {
    cards.push({ front: `Why does ${d.term.toLowerCase()} matter? Explain it in your own words.`, back: d.definition, type: 'why', topic: d.term });
  }
  return cards.slice(0, n + 3);
}

export function localQuiz(text: string, n = 10, only?: QuizKind): Quiz {
  const sents = sentences(text);
  const terms = keyTerms(text, 40).filter((t) => t.score > 2);
  const ranked = scoreSentences(sents, terms).sort((a, b) => b.score - a.score);
  const items: QuizItem[] = [];
  const used = new Set<number>();
  for (const t of terms) {
    if (items.length >= n) break;
    const hit = ranked.find((r) => !used.has(r.i) && r.s.toLowerCase().includes(t.term));
    if (!hit) continue;
    const q = blank(hit.s, t.term);
    if (!q) continue;
    used.add(hit.i);
    const others = terms.filter((x) => x.term !== t.term && !x.term.includes(t.term) && !t.term.includes(x.term));
    const pool = others.slice(0, 12).sort(() => Math.random() - 0.5).slice(0, 3).map((x) => x.term);
    if (only === 'short' || (!only && items.length % 3 === 2) || pool.length < 3) {
      items.push({ id: crypto.randomUUID(), kind: 'short', q: `Fill the gap: ${q}`, answer: t.term, why: hit.s, topic: cap(t.term) });
    } else {
      const options = [...pool, t.term].sort(() => Math.random() - 0.5);
      items.push({ id: crypto.randomUUID(), kind: 'mcq', q: `Which term fits the gap? ${q}`, options, answer: t.term, why: hit.s, topic: cap(t.term) });
    }
  }
  return { items, createdAt: Date.now(), engine: 'local' };
}

/** Rough check of a typed answer against the expected one. */
export function matchScore(given: string, expected: string): number {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const g = norm(given);
  const e = norm(expected);
  if (!g) return 0;
  if (g === e) return 1;
  // The whole expected phrase inside a longer answer counts, but only as whole words, never a fragment.
  if (` ${g} `.includes(` ${e} `)) return 1;
  const ew = new Set(e.split(' ').filter((w) => (w.length > 2 || /\d/.test(w)) && !STOP.has(w)));
  if (!ew.size) return 0;
  const gw = new Set(g.split(' '));
  let hit = 0;
  // A near match allows plurals and small endings (delusion / delusions), not a cut-off word (delu).
  const near = (x: string, w: string) => x.length > 3 && Math.abs(x.length - w.length) <= 2 && (w.startsWith(x) || x.startsWith(w));
  for (const w of ew) if (gw.has(w) || [...gw].some((x) => near(x, w))) hit++;
  return hit / ew.size;
}

export interface Chunk { id: number; sourceId: string; sourceTitle: string; text: string }

export function chunk(sources: { id: string; title: string; text: string }[], size = 1100): Chunk[] {
  const out: Chunk[] = [];
  for (const src of sources) {
    const paras = clean(src.text).split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/);
    let buf = '';
    for (const p of paras) {
      if ((buf + ' ' + p).length > size && buf) {
        out.push({ id: out.length + 1, sourceId: src.id, sourceTitle: src.title, text: buf.trim() });
        buf = '';
      }
      buf += ' ' + p;
    }
    if (buf.trim()) out.push({ id: out.length + 1, sourceId: src.id, sourceTitle: src.title, text: buf.trim() });
  }
  return out;
}

/** BM25 retrieval over chunks. */
export function retrieve(chunks: Chunk[], query: string, k = 6): Chunk[] {
  const q = words(query).filter((w) => !STOP.has(w));
  if (!q.length) return chunks.slice(0, k);
  const docs = chunks.map((c) => words(c.text));
  const avg = docs.reduce((a, d) => a + d.length, 0) / Math.max(1, docs.length);
  const df = new Map<string, number>();
  for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = docs.length;
  const scored = docs.map((d, i) => {
    const tf = new Map<string, number>();
    d.forEach((w) => tf.set(w, (tf.get(w) ?? 0) + 1));
    let s = 0;
    for (const term of q) {
      const f = tf.get(term) ?? [...tf.keys()].filter((w) => w.startsWith(term.slice(0, Math.max(4, term.length - 2)))).reduce((a, w) => a + (tf.get(w) ?? 0), 0);
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(term) ?? 1) + 0.5) / ((df.get(term) ?? 1) + 0.5));
      s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.length / avg));
    }
    return { c: chunks[i], s };
  });
  return scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.c);
}

/** Free recall check: which key points does the written recall cover? */
export function recallCoverage(recall: string, points: string[]): { point: string; hit: boolean }[] {
  const rw = new Set(words(recall).filter((w) => !STOP.has(w)));
  return points.map((p) => {
    const pw = [...new Set(words(p).filter((w) => !STOP.has(w) && w.length > 3))];
    if (!pw.length) return { point: p, hit: false };
    const hit = pw.filter((w) => rw.has(w) || [...rw].some((r) => r.length > 4 && (r.startsWith(w.slice(0, 5)) || w.startsWith(r.slice(0, 5))))).length;
    return { point: p, hit: hit / pw.length >= 0.34 };
  });
}

/** Pick evenly spread pieces of a long text so a model sees the whole document, not only the start. */
export function sample(text: string, max: number): string {
  if (text.length <= max) return text;
  const parts = 12;
  const size = Math.floor(max / parts);
  const step = Math.floor((text.length - size) / (parts - 1));
  return Array.from({ length: parts }, (_, i) => text.slice(i * step, i * step + size)).join('\n[...]\n');
}
