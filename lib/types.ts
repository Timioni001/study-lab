export type SourceKind = 'pdf' | 'text' | 'wiki' | 'file';

export interface Source {
  id: string;
  title: string;
  kind: SourceKind;
  text: string;
  pages?: number;
  url?: string;
  addedAt: number;
}

export interface Concept { term: string; definition: string }
export interface GuideSection { heading: string; points: string[] }
export interface WhyQuestion { q: string; a: string }
export interface Confusion { a: string; b: string; difference: string }

export interface StudyGuide {
  overview: string;
  keyPoints: string[];
  concepts: Concept[];
  sections: GuideSection[];
  why: WhyQuestion[];
  confusions: Confusion[];
  createdAt: number;
  engine: Engine;
}

export type QuizKind = 'mcq' | 'short';
export interface QuizItem {
  id: string;
  kind: QuizKind;
  q: string;
  options?: string[];
  answer: string;
  why: string;
  topic?: string;
}
export interface Quiz { items: QuizItem[]; createdAt: number; engine: Engine; from?: 'sources' | 'cards' }

export interface WikiRef { title: string; description?: string; extract: string; url: string; thumbnail?: string; query: string }
export interface PaperRef { title: string; authors: string; year?: number; venue?: string; cites?: number; url: string; openAccess?: string; query: string }
export interface References { wiki: WikiRef[]; papers: PaperRef[]; createdAt: number }

export type Engine = 'ai' | 'local';

export interface Notebook {
  id: string;
  title: string;
  hue: number;
  createdAt: number;
  updatedAt: number;
  sources: Source[];
  guide?: StudyGuide;
  quiz?: Quiz;
  refs?: References;
  /** Days you need this by. Sets the review gap (guide rule 06). */
  examDate?: string;
  /** Groups notebooks in the library, for example "Biology". */
  subject?: string;
  pinned?: boolean;
  /** Archived notebooks keep their cards but stay out of reviews and counts. */
  archived?: boolean;
}

export interface Note { id: string; title: string; body: string; createdAt: number; updatedAt: number }

/** One finished practice test. */
export interface TestAttempt {
  id: string;
  notebookId: string;
  at: number;
  right: number;
  total: number;
  ms: number;
  exam: boolean;
  from: 'sources' | 'cards';
}

/** One finished focus block. The id is its start time, so two open tabs cannot save it twice. */
export interface FocusSession { id: string; at: number; minutes: number }

export type CardType = 'qa' | 'cloze' | 'why';
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export interface Srs {
  state: CardState;
  ef: number;
  interval: number;
  reps: number;
  lapses: number;
  /** yyyy-mm-dd, local day the card is next due. */
  due: string;
  /** Correct answers in the current session, for the relearning criterion. */
  streak: number;
  last?: number;
  /** FSRS stability in days. Missing on cards made before FSRS. */
  s?: number;
  /** FSRS difficulty, 1 to 10. */
  d?: number;
}

export interface Card {
  id: string;
  notebookId: string;
  front: string;
  back: string;
  type: CardType;
  topic?: string;
  createdAt: number;
  srs: Srs;
  flagged?: boolean;
  /** Paused cards stay in the notebook but never come up for review. */
  suspended?: boolean;
}

export interface ReviewLog { at: number; cardId: string; notebookId: string; correct: boolean; grade: Grade; firstTry: boolean;
  /** Where the card was in its schedule before this answer. Missing on older entries. */
  state?: CardState;
  /** Time spent on the card, capped so a break does not count as study. */
  ms?: number;
  /** Answered in a practice session, which leaves the schedule alone. */
  practice?: boolean;
}

/** Answer quality: 0 again, 3 hard, 4 good, 5 easy. */
export type Grade = 0 | 3 | 4 | 5;

export interface Settings {
  geminiKey?: string;
  groqKey?: string;
  newPerDay: number;
  name?: string;
  /** Share of cards you want to still know when they come due. FSRS sets the gaps from it. */
  retention?: number;
}
