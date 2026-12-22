/** Settings and your own challenges: kept in your Claude account, mirrored in this browser. */
import { type Db, type Snapshot, use } from './claude';
import { newId, readOwn, readRound, readSettings } from './settings';
import { get, mirrorLocally, set } from './store';
import type { OwnChallenge, Round, Settings } from './types';

type Edit = (s: Settings) => Settings;

export const SAVED = 'Saved to your account.';
const UNREACHABLE = 'Could not reach your account. Saved in this browser for now.';

let db: Db | null = null;
let base = '';
let loaded = false;
/** Edits made before the account answered. They are replayed on top of what it holds. */
let early: Edit[] = [];
let saving = false;
let saveAgain = false;
/** The last save of the settings failed, so this copy is newer than the account's. */
let unsavedSettings = false;

/** A plain copy with no undefined fields, which the store refuses. */
const withoutFlag = <T extends { unsaved?: boolean }>(x: T): T => {
  const { unsaved: _, ...rest } = x;
  return JSON.parse(JSON.stringify(rest)) as T;
};

const status = (saved: string) => set({ saved });

export function changeSettings(edit: Edit): void {
  set((s) => ({ settings: edit(s.settings) }));
  if (!loaded) early.push(edit);
  mirrorLocally();
  void saveSettings();
}

async function saveSettings(): Promise<void> {
  if (!loaded || !db) return;
  if (saving) { saveAgain = true; return; }
  saving = true;
  try {
    do {
      saveAgain = false;
      await db.doc(`${base}/settings`).set(JSON.parse(JSON.stringify(get().settings)));
    } while (saveAgain);
    unsavedSettings = false;
    status(SAVED);
  } catch { unsavedSettings = true; status(UNREACHABLE); }
  saving = false;
}

async function saveOwn(id: string): Promise<void> {
  const own = get().own[id];
  if (!db || !own) return;
  try {
    await db.doc(`${base}/${id}`).set({ type: 'challenge', ...withoutFlag(own) });
    const now = get().own[id];
    if (now) {
      set((s) => ({ own: { ...s.own, [id]: withoutFlag(now) } }));
      mirrorLocally();
    }
    status(SAVED);
  } catch { status(UNREACHABLE); }
}

export function addOwn(own: Omit<OwnChallenge, 'at' | 'unsaved'> & { at?: number }, id = newId('c')): string {
  set((s) => ({ own: { ...s.own, [id]: { ...own, at: own.at ?? Date.now(), unsaved: true } } }));
  mirrorLocally();
  void saveOwn(id);
  return id;
}

export function removeOwn(id: string): void {
  const s = get();
  const own = s.own[id];
  if (!own) return;
  const { [id]: _own, ...rest } = s.own;
  const { [id]: work, ...otherWork } = s.work;
  const starred = s.settings.stars.includes(id);
  set({
    own: rest,
    work: otherWork,
    removed: {
      what: 'Challenge removed.',
      undo: () => {
        addOwn(own, id);
        if (starred) toggleStar(id);
        if (work) set((now) => ({ work: { ...now.work, [id]: work } }));
      },
    },
  });
  if (starred) changeSettings((x) => ({ ...x, stars: x.stars.filter((i) => i !== id) }));
  else mirrorLocally();
  db?.doc(`${base}/${id}`).delete().catch(() => status('Could not remove it from your account. It may come back.'));
}

/* History. One document per graded answer, in its own list. */

const HISTORY = 300;
const roundPath = (id: string) => `${base}/lists/rounds/${id}`;
let roundsLoaded = false;

async function pushRound(id: string): Promise<void> {
  const round = get().rounds[id];
  if (!db || !round) return;
  try {
    await db.doc(roundPath(id)).set(withoutFlag(round));
    // Unless it changed while saving, it is now safe.
    if (get().rounds[id] === round) set((s) => ({ rounds: { ...s.rounds, [id]: withoutFlag(round) } }));
    mirrorLocally();
    status(SAVED);
  } catch { status(UNREACHABLE); }
}

export function saveRound(id: string, round: Round): void {
  set((s) => ({ rounds: { ...s.rounds, [id]: { ...round, unsaved: true } } }));
  mirrorLocally();
  void pushRound(id);
}

export function removeRound(id: string): void {
  const round = get().rounds[id];
  if (!round) return;
  const { [id]: _round, ...rest } = get().rounds;
  set({ rounds: rest, removed: { what: 'Round removed from your history.', undo: () => saveRound(id, round) } });
  mirrorLocally();
  db?.doc(roundPath(id)).delete().catch(() => status('Could not remove it from your account. It may come back.'));
}

export function applyRounds(snap: Snapshot): void {
  if (snap.metadata?.fromCache) return;
  const rounds: Record<string, Round> = {};
  for (const d of snap.docs) { const r = readRound(d.data()); if (r) rounds[d.id] = r; }
  const unsaved = Object.entries(get().rounds).filter(([, r]) => r.unsaved);
  for (const [id, r] of unsaved) rounds[id] = r;
  set({ rounds });
  mirrorLocally();
  if (!roundsLoaded) { roundsLoaded = true; for (const [id] of unsaved) void pushRound(id); }
}

export const toggleStar = (id: string): void =>
  changeSettings((s) => ({ ...s, stars: s.stars.includes(id) ? s.stars.filter((i) => i !== id) : [...s.stars, id] }));

export function applySnapshot(snap: Snapshot): void {
  if (snap.metadata?.fromCache) return;
  const own: Record<string, OwnChallenge> = {};
  let remote: unknown = null;
  for (const d of snap.docs) {
    if (d.id === 'settings') remote = d.data();
    else {
      const c = readOwn(d.data());
      if (c) own[d.id] = c;
    }
  }
  const unsaved = Object.entries(get().own).filter(([, c]) => c.unsaved);
  for (const [id, c] of unsaved) own[id] = c;

  const first = !loaded;
  loaded = true;
  if (first) {
    if (remote) set({ settings: early.reduce((s, edit) => edit(s), readSettings(remote)) });
    const edited = early.length > 0;
    early = [];
    set({ own });
    for (const [id] of unsaved) void saveOwn(id);
    if (!remote || edited) void saveSettings();
    else status(SAVED);
  } else {
    set({ own });
    if (unsavedSettings) void saveSettings();
    else if (remote && !saving) set({ settings: readSettings(remote) });
  }
  mirrorLocally();
}

export async function connectAccount(onFirstLoad: () => void): Promise<void> {
  const slow = setTimeout(() => { if (!loaded) status('Saved in this browser. Your account has not answered yet.'); }, 10_000);
  const [store, user] = await Promise.all([use('db'), use('user')]);
  const id = await user?.id().catch(() => null);
  if (!store || !id) { clearTimeout(slow); status('Saved in this browser only.'); return; }
  db = store;
  base = `data/users/${id}`;
  db.collection(base).onSnapshot((snap) => {
    const first = !loaded;
    applySnapshot(snap);
    if (loaded) clearTimeout(slow);
    if (first && loaded) onFirstLoad();
  }, () => { clearTimeout(slow); status(UNREACHABLE); });
  db.collection(`${base}/lists/rounds`).orderBy('at', 'desc').limit(HISTORY).onSnapshot(applyRounds, () => status(UNREACHABLE));
}

