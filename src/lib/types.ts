import type { SubId } from '../data/categories';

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
}

/** Everything in progress on one challenge. */
export interface Work { tries: Try[]; text: string; secs: number; done: boolean }

export interface OwnChallenge { sub: SubId; text: string; scene: string; at: number; unsaved?: boolean }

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
  words: string[];
}
