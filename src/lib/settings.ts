import { BASICS } from '../data/challenges';
import { isSub, SUBS, type SubId } from '../data/categories';
import type { Accent, Feedback, Look, OwnChallenge, Settings, Try, Work } from './types';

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
  };
}

export function readOwn(raw: unknown): OwnChallenge | null {
  const x = obj(raw);
  const sub = subFrom(x.sub ?? x.track);
  if (!sub || typeof x.text !== 'string' || !x.text) return null;
  const own: OwnChallenge = { sub, text: x.text, scene: typeof x.scene === 'string' ? x.scene : '', at: Number(x.at) || 0 };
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
  return { tries, text: typeof x.text === 'string' ? x.text : '', secs: Number(x.secs) || 0, done: Boolean(x.done) && tries.length > 0 };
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
