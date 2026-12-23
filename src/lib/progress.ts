/** What your history says: averages, what to practice today, which words to bring back. */
import { CATEGORIES, SUBS, type SubId } from '../data/categories';
import { BASICS, type Challenge, type Level } from '../data/challenges';
import { SCORE_KEYS, type Round, type ScoreKey, type Word } from './types';

export const USES_TO_LEARN = 3;

export const total = (scores: Record<ScoreKey, number>): number => SCORE_KEYS.reduce((n, k) => n + scores[k], 0);
export const newestFirst = (rounds: Record<string, Round>): [string, Round][] =>
  Object.entries(rounds).sort(([, a], [, b]) => b.at - a.at);

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
export const averages = (rounds: Round[]): Record<ScoreKey, number> =>
  Object.fromEntries(SCORE_KEYS.map((k) => [k, mean(rounds.map((r) => r.scores[k]))])) as Record<ScoreKey, number>;

export const bestFor = (rounds: Record<string, Round>, challenge: string): number =>
  Math.max(0, ...Object.values(rounds).filter((r) => r.challenge === challenge).map((r) => total(r.scores)));

/** The skill to watch, once there is enough to say so and one really is lowest. */
export function weakest(recent: Round[]): { key: ScoreKey; score: number } | null {
  if (recent.length < 3) return null;
  const avg = averages(recent.slice(0, 10));
  const [low, next] = [...SCORE_KEYS].sort((a, b) => avg[a] - avg[b]);
  return avg[next] - avg[low] >= 0.2 ? { key: low, score: avg[low] } : null;
}

const hash = (s: string): number => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** One challenge to do today. `skip` counts how often the person asked for another. */
export function pickToday(history: Round[], day: string, skip = 0): { challenge: Challenge; reason: string } {
  const recent = history.slice(0, 10);
  const avg = recent.length ? mean(recent.map((r) => total(r.scores))) : 0;
  const level: Level = avg < 22 ? 1 : avg < 30 ? 2 : 3;
  const ranked = CATEGORIES.map((cat) => {
    const mine = history.filter((r) => SUBS[r.sub].category.id === cat.id).slice(0, 10);
    return { cat, score: mine.length ? mean(mine.map((r) => total(r.scores))) : -1 };
  }).sort((a, b) => a.score - b.score);
  const place = skip % ranked.length;
  const { cat, score } = ranked[place];

  const tried = new Set(history.map((r) => r.challenge));
  const here = Object.values(BASICS).filter((c) => SUBS[c.sub].category.id === cat.id);
  const fresh = here.filter((c) => !tried.has(c.id));
  const options = [fresh.filter((c) => c.level === level), fresh, here].find((l) => l.length)!;
  const challenge = options[(hash(day) + Math.floor(skip / ranked.length)) % options.length];

  const practiced = ranked.filter((r) => r.score >= 0);
  const reason = !history.length ? 'A good one to start with.'
    : score < 0 ? `You have not practiced ${cat.name.toLowerCase()} yet.`
      : practiced.length > 1 && ranked[place] === practiced[0] ? `${cat.name} is where your scores are lowest.`
        : `More practice in ${cat.name.toLowerCase()}.`;
  return { challenge, reason };
}

/** A word you have been taught but not used enough, from the same category, longest-waiting first. */
export const wordToBringBack = (bank: Word[], sub: SubId): Word | null =>
  bank.filter((w) => w.uses < USES_TO_LEARN && SUBS[w.sub].category.id === SUBS[sub].category.id)
    .sort((a, b) => a.uses - b.uses || a.at - b.at)[0] ?? null;

export const localDay = (d = new Date()): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
