import type { SubId } from '../data/categories';
import type { Level } from '../data/challenges';

export const SCORE_KEYS = ['clarity', 'structure', 'specificity', 'concision'] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];

export interface Feedback {
  scores: Record<ScoreKey, { score: number; quote?: string; note?: string }>;
  strength: string;
  fix: { title: string; why: string; how: string };
  tighter: string;
  change?: string;
}

export interface Language {
  swaps: { from: string; to: string; why?: string }[];
  sentences: { before: string; after: string; why?: string }[];
  word: { word: string; say?: string; meaning: string; example?: string } | null;
  phrase: { text: string; when?: string } | null;
}

export interface Try {
  id: string;
  text: string;
  secs: number;
  fb: Feedback;
  lang?: Language | null;
  out?: string;
  /** Words from your word list that this answer used. */
  used?: string[];
}

export interface Turn { who: 'them' | 'you'; text: string }
export interface Review { score: number; strength: string; fix: string; said: string; better: string }
/** The back-and-forth after a graded answer. */
export interface FollowUp { turns: Turn[]; draft: string; review?: Review }

/** Everything in progress on one challenge. */
export interface Work { tries: Try[]; text: string; secs: number; done: boolean; follow?: FollowUp }

/** One graded answer, kept in your history. */
export interface Round {
  challenge: string;
  sub: SubId;
  text: string;
  level?: Level;
  at: number;
  secs: number;
  answer: string;
  scores: Record<ScoreKey, number>;
  fix: string;
  followUp?: { score: number; fix: string };
  unsaved?: boolean;
}

/** A word you were taught. It comes back until you have used it a few times. */
export interface Word { word: string; meaning: string; say: string; example: string; sub: SubId; at: number; uses: number }

export interface Patterns { at: number; items: { title: string; detail: string; tip: string }[] }

export interface OwnChallenge { sub: SubId; level?: Level; text: string; scene: string; at: number; unsaved?: boolean }

export type Accent = 'blue' | 'cyan' | 'green' | 'orange' | 'pink' | 'mono';
export type Look = 'dark' | 'light' | 'auto';

export interface Settings {
  type: 'settings';
  accent: Accent;
  look: Look;
  tough: number;
  focus: number;
  last: string;
  time: Partial<Record<SubId, number>>;
  stars: string[];
  /** Every word suggested so far, so none repeats. */
  words: string[];
  bank: Word[];
  patterns: Patterns | null;
}
