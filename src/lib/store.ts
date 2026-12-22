import { create } from 'zustand';
import { BASICS, type Challenge } from '../data/challenges';
import { SUBS, type SubId } from '../data/categories';
import type { Dictation } from './claude';
import { emptyWork, readAllOwn, readSettings } from './settings';
import type { OwnChallenge, Settings, Work } from './types';

export type Phase = 'idle' | 'starting' | 'recording' | 'grading' | 'making';

export interface AppState {
  settings: Settings;
  own: Record<string, OwnChallenge>;
  work: Record<string, Work>;
  /** Id of the open challenge, or '' for the home page. */
  view: string;
  topic: string;
  target: SubId;
  phase: Phase;
  /** Live guess at words still being spoken. */
  partial: string;
  note: string;
  noteIsError: boolean;
  saved: string;
  removed: { id: string; own: OwnChallenge; starred: boolean; work?: Work } | null;
  /** undefined while connecting, null when there is no mic here. */
  mic: Dictation | null | undefined;
  /** Requests under way, keyed by try id and part. */
  busy: Record<string, boolean>;
}

const readLocal = (key: string): unknown => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};

const settings = readSettings(readLocal('sib-settings'));

export const useApp = create<AppState>()(() => ({
  settings,
  own: readAllOwn(readLocal('sib-challenges')),
  work: {},
  view: '',
  topic: '',
  target: 'work',
  phase: 'idle',
  partial: '',
  note: '',
  noteIsError: false,
  saved: '',
  removed: null,
  mic: undefined,
  busy: {},
}));

export const get = useApp.getState;
export const set = useApp.setState;

export const isLocked = (phase: Phase): boolean => phase !== 'idle';

export function mirrorLocally(): void {
  try {
    localStorage.setItem('sib-settings', JSON.stringify(get().settings));
    localStorage.setItem('sib-challenges', JSON.stringify(get().own));
  } catch { /* Private windows may refuse storage. The account copy still works. */ }
}

export function find(id: string, own = get().own): Challenge | null {
  if (Object.hasOwn(BASICS, id)) return BASICS[id];
  return Object.hasOwn(own, id) ? { id, sub: own[id].sub, text: own[id].text, scene: own[id].scene } : null;
}

/** Your own challenges first, newest first, then the basics. */
export function challengesIn(sub: SubId, own: Record<string, OwnChallenge>): Challenge[] {
  return allChallenges(own).filter((c) => c.sub === sub);
}
export function allChallenges(own: Record<string, OwnChallenge>): Challenge[] {
  const mine = Object.keys(own).sort((a, b) => own[b].at - own[a].at).map((id) => find(id, own)!);
  return [...mine, ...Object.values(BASICS)];
}

export const timeFor = (sub: SubId, s: Settings): number => s.time[sub] ?? SUBS[sub].secs;
export const workOn = (id: string): Work => get().work[id] ?? emptyWork();
export const setWork = (id: string, patch: Partial<Work>): void =>
  set((s) => ({ work: { ...s.work, [id]: { ...(s.work[id] ?? emptyWork()), ...patch } } }));
export const say = (note: string, noteIsError = false): void => set({ note, noteIsError });
