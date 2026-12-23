# Study Lab

Drop in a PDF or your notes. Study Lab turns them into a study guide, flashcards and a practice test, then schedules your reviews the way the research on learning says works.

It is built on the guide **How to learn any skill faster and forget less** by [@0x_TIMii](https://x.com/0x_TIMii). NotebookLM helps you read your sources. Study Lab helps you remember them.

## What it does

- **Sources:** PDFs (read in your browser with PDF.js), text and Markdown files, pasted notes, and Wikipedia articles.
- **Study guide:** overview, key points, concepts, sections, "why" questions and the ideas that are easy to confuse. It can read itself aloud.
- **Flashcards:** question, fill the gap and why cards. Type your answer before you flip and it is checked for you. Import from Anki, export as CSV. Search, filter and sort them, and flag, pause, reset, retopic or delete many at once.
- **Practice test:** 5 to 20 questions from your sources or your cards, multiple choice, written or mixed. Get answers as you go or at the end like an exam, with an optional time limit. Every result is kept, and missed questions become cards.
- **Blank page recall:** write what you remember, see which key points you covered, turn the misses into cards.
- **Ask:** questions answered from your sources only, with the passages cited.
- **Notes:** write in your own words with Markdown. A note can become a source for new cards and tests, and selected text in a note or source becomes a card.
- **References:** Wikipedia summaries for each key concept and research papers from OpenAlex (Crossref as a backup).

And across your whole library:

- **Review:** undo, flag, edit or pause a card without leaving the session.
- **Practice:** drill the hardest cards, flagged cards or everything, without moving your review dates.
- **Plan:** set exam dates and see how many new cards to start each day, how much you would recall on the day if you stopped now, and a calendar of what is due. Exam dates export to any calendar app.
- **Progress:** how much you remember by week against your target, a 26 week activity map, reviews coming up, card stages and the cards you miss most.
- **Library:** subjects, pins, an archive and sorting.
- **Search:** Ctrl K or Cmd K finds notebooks, cards, notes and source text, and runs actions.
- **Focus timer:** 15, 25 or 50 minute blocks with breaks.
- **Light and dark** themes, and it installs as an app that reviews offline.

## The method in the app

| Rule from the guide | What Study Lab does |
| --- | --- |
| Recall before you review | Every card asks for your answer first |
| Widen the gap after a correct answer, reset it after a miss | FSRS: each gap comes from the card's stability and your chosen retention (80 to 95%). First gap 1 day, a miss starts again at 1 day |
| Right three times in the first session, then once in each later session | New cards stay in the session until you get them right 3 times |
| Choose the gap from the date you need it | Set "Need it by" and gaps stay under a third of the time left |
| Mix the types that are easy to confuse | Reviews interleave notebooks and topics |
| Aim for about 85% correct | Each session shows your first try score against an 85% mark |
| Judge by a test taken days later | Scores come from first tries, not from how a session felt |

The scheduler lives in `lib/srs.ts` and is tested in `lib/srs.test.ts`. Session building, statistics, exam planning, tests from cards and search are plain functions in `lib/`, tested in `lib/study.test.ts`.

## AI is optional

Study Lab works with no key at all. A built-in generator runs in the browser and makes guides, cards and tests from the text itself.

Add one free key to switch on AI generation, answer grading and Ask:

| Variable | Where to get it |
| --- | --- |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey), free tier |
| `GROQ_API_KEY` | [GroqCloud](https://console.groq.com/keys), free tier |

Optional: `GEMINI_MODEL` (default tries `gemini-flash-latest`, then `gemini-3.5-flash-lite`, then `gemini-3.8-flash`) and `GROQ_MODEL`.

People using the site can also paste their own key in Settings. It stays in their browser and is sent only with their own AI requests.

## Privacy

Notebooks, cards, notes, tests and review history are stored in your browser (IndexedDB). Back them up or move them from Settings. Text only leaves the device when you use AI (sent to the provider you chose) or look up references (search terms sent to Wikipedia and OpenAlex).

## Run it

```bash
npm install
cp .env.example .env.local   # optional, add a key
npm run dev
```

```bash
npm test         # unit tests
npm run build    # production build
```

## Deploy on Vercel

Import the repo in Vercel. No settings are needed. To turn on AI, add `GEMINI_API_KEY` under Project Settings, Environment Variables, then redeploy.

## Stack

Next.js 16, React 19, Tailwind CSS 4, PDF.js, idb-keyval. Type set in Geist, Inter Tight and EB Garamond.

## License

MIT
