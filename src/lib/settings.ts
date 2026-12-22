import { BASICS, isLevel } from '../data/challenges';
import { isSub, SUBS, type SubId } from '../data/categories';
import { type Accent, type Feedback, type FollowUp, type Look, type OwnChallenge, type Patterns, type Round, SCORE_KEYS, type Settings, type Try, type Word, type Work } from './types';

export const ACCENTS: Record<Accent, string> = { blue: 'Blue', cyan: 'Cyan', green: 'Green', orange: 'Orange', pink: 'Pink', mono: 'Plain' };
export const LOOKS: Record<Look, string> = { dark: 'Dark', light: 'Light', auto: 'Match Claude' };
export const COACHES = ['Gentle', 'Honest', 'Tough'];
export const TIMES: [number, string][] = [[30, '30 seconds'], [60, '1 minute'], [120, '2 minutes'], [180, '3 minutes'], [300, '5 minutes'], [600, '10 minutes'], [0, 'No limit']];
export const FOCUS = ['Everything', 'Lead with the point', 'Be more specific', 'Cut the filler', 'Explain it simply', 'Explain tradeoffs', 'Tell it in order', 'Sound sure of myself'];

/** Version 1 had four tracks. These are where their saved challenges and times go now. */
const OLD_TRACKS: Record<string, { home: SubId; subs: SubId[] }> = {
  talk: { home: 'work', subs: ['work', 'personal', 'people', 'stories'] },
  tech: { home: 'explain', subs: ['explain', 'nontech', 'incidents'] },
  prompt: { home: 'everyday', subs: ['better', 'everyday'] },
  agent: { home: 'agents', subs: ['agents'] },
};
const OLD_DEFAULTS: Record<string, number> = { talk: 60, tech: 120, prompt: 60, agent: 120 };

type Loose = Record<string, unknown>;
const obj = (x: unknown): Loose => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Loose) : {});
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
const validTime = (n: unknown): n is number => TIMES.some(([v]) => v === n);

export const subFrom = (x: unknown): SubId | null =>
  isSub(x) ? x : typeof x === 'string' && Object.hasOwn(OLD_TRACKS, x) ? OLD_TRACKS[x].home : null;

const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const rows = (x: unknown): Loose[] => (Array.isArray(x) ? x.map(obj) : []);

const readBank = (raw: unknown): Word[] => rows(raw).flatMap((w) => (str(w.word) && str(w.meaning) && isSub(w.sub)
  ? [{ word: str(w.word), meaning: str(w.meaning), say: str(w.say), example: str(w.example), sub: w.sub, at: Number(w.at) || 0, uses: Number(w.uses) || 0 }] : [])).slice(-120);

function readPatterns(raw: unknown): Patterns | null {
  const items = rows(obj(raw).items).filter((i) => str(i.title)).map((i) => ({ title: str(i.title), detail: str(i.detail), tip: str(i.tip) }));
  return items.length ? { at: Number(obj(raw).at) || 0, items } : null;
}

export function readRound(raw: unknown): Round | null {
  const x = obj(raw);
  const s = obj(x.scores);
  if (!isSub(x.sub) || !str(x.challenge) || !SCORE_KEYS.every((k) => Number.isFinite(s[k]))) return null;
  const f = obj(x.followUp);
  const round: Round = {
    challenge: str(x.challenge), sub: x.sub, text: str(x.text), at: Number(x.at) || 0, secs: Number(x.secs) || 0, answer: str(x.answer),
    scores: Object.fromEntries(SCORE_KEYS.map((k) => [k, Number(s[k])])) as Round['scores'], fix: str(x.fix),
  };
  if (isLevel(x.level)) round.level = x.level;
  if (Number.isFinite(f.score)) round.followUp = { score: Number(f.score), fix: str(f.fix) };
  if (x.unsaved) round.unsaved = true;
  return round;
}

export const readAllRounds = (raw: unknown): Record<string, Round> =>
  Object.fromEntries(Object.entries(obj(raw)).flatMap(([id, v]) => { const r = readRound(v); return r ? [[id, r]] : []; }));

export function readSettings(raw: unknown): Settings {
  const x = obj(raw);
  const rawTime = obj(x.time);
  const time: Settings['time'] = {};
  for (const [track, { subs }] of Object.entries(OLD_TRACKS)) {
    const old = rawTime[track];
    if (validTime(old) && old !== OLD_DEFAULTS[track]) for (const s of subs) time[s] = old;
  }
  for (const s of Object.keys(SUBS) as SubId[]) if (validTime(rawTime[s])) time[s] = rawTime[s];
  const last = typeof x.last === 'string' ? x.last : obj(x.last)[String(x.track)];
  return {
    type: 'settings',
    accent: typeof x.accent === 'string' && Object.hasOwn(ACCENTS, x.accent) ? (x.accent as Accent) : 'blue',
    look: typeof x.look === 'string' && Object.hasOwn(LOOKS, x.look) ? (x.look as Look) : 'dark',
    tough: typeof x.tough === 'number' && COACHES[x.tough] ? x.tough : 1,
    focus: typeof x.focus === 'number' && FOCUS[x.focus] ? x.focus : 0,
    last: typeof last === 'string' ? last : '',
    time,
    stars: strings(x.stars),
    words: strings(x.words).slice(-200),
    bank: readBank(x.bank),
    patterns: readPatterns(x.patterns),
  };
}

export function readOwn(raw: unknown): OwnChallenge | null {
  const x = obj(raw);
  const sub = subFrom(x.sub ?? x.track);
  if (!sub || typeof x.text !== 'string' || !x.text) return null;
  const own: OwnChallenge = { sub, text: x.text, scene: typeof x.scene === 'string' ? x.scene : '', at: Number(x.at) || 0 };
  if (isLevel(x.level)) own.level = x.level;
  if (x.unsaved || x.un) own.unsaved = true;
  return own;
}

export function readAllOwn(raw: unknown): Record<string, OwnChallenge> {
  return Object.fromEntries(Object.entries(obj(raw)).flatMap(([id, v]) => {
    const own = readOwn(v);
    return own && !Object.hasOwn(BASICS, id) ? [[id, own]] : [];
  }));
}

export const emptyWork = (): Work => ({ tries: [], text: '', secs: 0, done: false });
export const newId = (prefix: string): string => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function readWork(raw: unknown): Work {
  const x = obj(raw);
  const tries = (Array.isArray(x.tries) ? x.tries : []).filter((t) => obj(t).fb)
    .map((t): Try => ({ ...(t as Try), id: (t as Try).id ?? newId('t'), fb: (t as Try).fb as Feedback }));
  const work: Work = { tries, text: str(x.text), secs: Number(x.secs) || 0, done: Boolean(x.done) && tries.length > 0 };
  if (Array.isArray(obj(x.follow).turns)) work.follow = x.follow as FollowUp;
  return work;
}

/** Practice in progress, carried across a reload to a new version. Reads version 1's shape too. */
export function readSession(raw: unknown): { work: Record<string, Work>; topic: string; view: string } | null {
  const x = obj(raw);
  const old = obj(x.S);
  const src = x.work ? x : old;
  if (!src.work && !old.id) return null;
  const work = Object.fromEntries(Object.entries(obj(src.work)).map(([id, w]) => [id, readWork(w)]));
  if (typeof old.id === 'string' && old.id) work[old.id] = readWork({ ...old, done: x.done });
  return { work, topic: typeof src.topic === 'string' ? src.topic : '', view: String(x.view ?? old.id ?? '') };
}
