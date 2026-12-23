// Prompts for the AI path. Each one asks for strict JSON and builds in the guide's method:
// recall over recognition, "why" questions, mixing similar items, and feedback on the task.

const BASE = `You are Study Lab, a study coach. You turn a learner's sources into study material.
Use only facts found in the sources. Do not invent facts, numbers or citations. Write plain, clear English.
Never use em dashes. Return only valid JSON that matches the schema given.`;

export const prompts = {
  guide: (text: string, title: string) => ({
    system: BASE,
    user: `Make a study guide for "${title}" from the sources below.
Schema:
{"overview": string (3 to 5 sentences),
 "keyPoints": string[] (6 to 10 short sentences, the ideas that matter most),
 "concepts": [{"term": string, "definition": string (one or two sentences)}] (8 to 16),
 "sections": [{"heading": string, "points": string[] (3 to 6)}] (3 to 6 sections in the order of the material),
 "why": [{"q": string (a "why is this true" or "how does this follow" question), "a": string (the explanation)}] (5 to 8),
 "confusions": [{"a": string, "b": string, "difference": string}] (2 to 5 pairs of ideas that are easy to mix up)}

SOURCES:
${text}`,
  }),

  cards: (text: string, title: string, n: number, existing: string[]) => ({
    system: BASE,
    user: `Write ${n} flashcards for "${title}" from the sources below.
Rules:
- Each card tests one idea. The learner must recall the answer, not recognise it.
- Mix three types: "qa" (a direct question), "cloze" (a sentence with the key term replaced by _____ , answer is the term), "why" (asks why or how something is true, answer explains it).
- About half "qa", a quarter "cloze", a quarter "why".
- Keep fronts under 200 characters and backs under 300.
- Set "topic" to a 1 to 3 word label so similar cards can be mixed in review.
${existing.length ? `- Do not repeat these existing cards: ${existing.slice(0, 60).join(' | ')}` : ''}
Schema: {"cards": [{"front": string, "back": string, "type": "qa"|"cloze"|"why", "topic": string}]}

SOURCES:
${text}`,
  }),

  quiz: (text: string, title: string, n: number, only?: 'mcq' | 'short') => ({
    system: BASE,
    user: `Write a ${n} question practice test for "${title}" from the sources below.
Rules:
- ${only === 'mcq' ? 'Every question is "mcq" with 4 options.' : only === 'short' ? 'Every question is "short" (answer in a few words).' : 'About two thirds "mcq" with 4 options and one third "short" (answer in a few words).'}
- Wrong options must be plausible ideas from the same material that are easy to confuse.
- Mix topics; do not group questions by topic.
- "why" explains the right answer in one or two sentences, pointing to what in the source makes it right.
Schema: {"items": [{"kind": "mcq"|"short", "q": string, "options": string[] (mcq only), "answer": string (for mcq it must equal one option exactly), "why": string, "topic": string}]}

SOURCES:
${text}`,
  }),

  ask: (question: string, passages: { id: number; title: string; text: string }[]) => ({
    system: BASE,
    user: `Answer the question using only the numbered passages. Cite passages inline like [2] or [1][3].
If the passages do not hold the answer, say so plainly and suggest what to add.
Keep it under 180 words. Then add one follow up question that would test the learner's understanding.
Schema: {"answer": string, "followUp": string}

QUESTION: ${question}

PASSAGES:
${passages.map((p) => `[${p.id}] (${p.title}) ${p.text}`).join('\n\n')}`,
  }),

  grade: (question: string, expected: string, given: string) => ({
    system: BASE,
    user: `A learner answered a flashcard from memory. Judge if the answer is correct in meaning, not wording.
Question: ${question}
Expected answer: ${expected}
Learner's answer: ${given}
Schema: {"verdict": "correct"|"partly"|"wrong", "feedback": string (one sentence about what to change in the answer, never about the learner)}`,
  }),

  recall: (recall: string, keyPoints: string[], title: string) => ({
    system: BASE,
    user: `A learner closed the book and wrote what they remember about "${title}". Compare it with the key points.
Feedback must be about the work and how to fix it, not praise or blame.
Schema: {"covered": number[] (indexes of key points the recall covers), "errors": string[] (things the recall states that are wrong, empty if none), "next": string (one or two sentences on what to study next)}

KEY POINTS:
${keyPoints.map((p, i) => `${i}. ${p}`).join('\n')}

LEARNER'S RECALL:
${recall}`,
  }),
};
