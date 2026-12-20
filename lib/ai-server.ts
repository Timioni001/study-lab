// Server side model calls. Free keys only: Google AI Studio (Gemini) or Groq.
// Keys come from env vars, or from the user's own key sent in a header from Settings.
import 'server-only';

export interface Keys { gemini?: string; groq?: string }

export function serverKeys(): Keys {
  return { gemini: process.env.GEMINI_API_KEY || undefined, groq: process.env.GROQ_API_KEY || undefined };
}

/** True when the request brings its own key, so the shared key is not being used. */
export function ownKey(req: Request): boolean {
  return /^[\w.-]{20,200}$/.test(req.headers.get('x-gemini-key') ?? '') || /^[\w.-]{20,200}$/.test(req.headers.get('x-groq-key') ?? '');
}

export function keysFrom(req: Request): Keys {
  const env = serverKeys();
  // A visitor's own key must look like a key: letters, digits, dashes, dots and underscores.
  const ok = (k: string | null) => (k && /^[\w.-]{20,200}$/.test(k) ? k : undefined);
  const userGemini = ok(req.headers.get('x-gemini-key'));
  const userGroq = ok(req.headers.get('x-groq-key'));
  return { gemini: userGemini || env.gemini, groq: userGroq || env.groq };
}

export class ModelError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

const GEMINI_MODELS = () => [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash'].filter(Boolean) as string[];
const GROQ_MODELS = () => [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile'].filter(Boolean) as string[];

/** Text limits per provider. Groq's free tier allows far fewer tokens per minute. */
export function charLimit(keys: Keys): number {
  return keys.gemini ? 90_000 : 20_000;
}

/** Fast mode: keep model "thinking" low, since study sets need speed more than deep reasoning. */
function thinkingFor(model: string): Record<string, unknown> | undefined {
  if (/2\.5/.test(model)) return { thinkingBudget: model.includes('lite') ? 0 : 512 };
  if (/latest|gemini-3/.test(model)) return { thinkingLevel: 'low' };
  return undefined;
}

// The route may run for 180 seconds. Stop starting new model calls well before that.
const BUDGET_MS = 165_000;
const left = (deadline: number) => deadline - Date.now();

async function geminiCall(deadline: number, key: string, model: string, system: string, user: string, thinking?: Record<string, unknown>) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4, ...(thinking ? { thinkingConfig: thinking } : {}) },
    }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(110_000, left(deadline)))),
  }).catch((e) => (e?.name === 'TimeoutError' ? 'timed out' : 'network error'));
}

async function gemini(deadline: number, key: string, system: string, user: string): Promise<string> {
  const tried: string[] = [];
  let quota = 0;
  for (const model of [...new Set(GEMINI_MODELS())]) {
    if (left(deadline) < 15_000) { tried.push('out of time'); break; }
    const thinking = thinkingFor(model);
    let res = await geminiCall(deadline, key, model, system, user, thinking);
    // A model that does not take this thinking setting answers 400: ask again without it.
    if (thinking && typeof res !== 'string' && res.status === 400 && /thinking/i.test(await res.clone().text())) {
      res = await geminiCall(deadline, key, model, system, user);
    }
    if (typeof res === 'string') { tried.push(`${model} ${res}`); continue; }
    if (res.status === 404 || res.status === 400 && (await res.clone().text()).includes('not found')) { tried.push(`${model} not available`); continue; }
    // Free keys have a separate per-minute limit for each model, so a busy model is no reason to stop.
    if (res.status === 429) { tried.push(`${model} quota`); quota++; continue; }
    if (res.status === 401 || res.status === 403) throw new ModelError('The Gemini key was refused. Check it in Settings.', 401);
    if (!res.ok) { tried.push(`${model}: ${res.status} ${(await res.text()).slice(0, 160)}`); continue; }
    const data = await res.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? '';
    if (text) return text;
    tried.push(`${model}: empty answer`);
  }
  console.error('gemini failed', tried.join(' | '));
  if (quota && quota === tried.length) throw new ModelError('The free AI quota is used up for now. Try again in a minute, or switch to the built-in generator.', 429);
  throw new ModelError(`Gemini did not answer (${tried.at(-1) ?? 'no model'}).`);
}

async function groq(deadline: number, key: string, system: string, user: string): Promise<string> {
  let last = '';
  for (const model of [...new Set(GROQ_MODELS())]) {
    if (left(deadline) < 15_000) { last = 'out of time'; break; }
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0.4, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      signal: AbortSignal.timeout(Math.max(1000, Math.min(110_000, left(deadline)))),
    }).catch(() => null);
    if (!res) { last = `${model} timed out`; continue; }
    if (res.status === 404 || res.status === 400 && (await res.clone().text()).includes('model')) { last = `${model} not available`; continue; }
    if (res.status === 429) throw new ModelError('The free AI quota is used up for now. Try again in a minute, or switch to the built-in generator.', 429);
    if (res.status === 401) throw new ModelError('The Groq key was refused. Check it in Settings.', 401);
    if (!res.ok) { last = `${model}: ${res.status}`; continue; }
    const data = await res.json() as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content ?? '';
    if (text) return text;
    last = `${model}: empty answer`;
  }
  throw new ModelError(`Groq did not answer (${last}).`);
}

function parseJson<T>(raw: string): T | null {
  const body = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try { return JSON.parse(body) as T; } catch { /* try the outer object */ }
  const m = body.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]) as T; } catch { /* fall through */ } }
  return null;
}

export async function completeJson<T>(keys: Keys, system: string, user: string, budgetMs = BUDGET_MS): Promise<T> {
  // A long answer sometimes comes back with broken JSON. Asking again almost always fixes it.
  const deadline = Date.now() + budgetMs;
  const ask = () => (keys.gemini ? gemini(deadline, keys.gemini, system, user) : keys.groq ? groq(deadline, keys.groq, system, user) : null);
  for (let attempt = 0; attempt < 2 && (attempt === 0 || left(deadline) > 30_000); attempt++) {
    const raw = await ask();
    if (raw === null) throw new ModelError('No AI key is set.', 400);
    const data = parseJson<T>(raw);
    if (data !== null) return data;
    console.error('bad json from model, attempt', attempt + 1);
  }
  throw new ModelError('The AI answer was not valid JSON. Try again.');
}
