/** Settings and your own challenges: kept in your Claude account, mirrored in this browser. */
import { type Db, type Snapshot, use } from './claude';
import { newId, readOwn, readSettings } from './settings';
import { get, mirrorLocally, set } from './store';
import type { OwnChallenge, Settings } from './types';

type Edit = (s: Settings) => Settings;

const SAVED = 'Saved to your account.';
const UNREACHABLE = 'Could not reach your account. Saved in this browser for now.';

let db: Db | null = null;
let base = '';
let loaded = false;
/** Edits made before the account answered. They are replayed on top of what it holds. */
let early: Edit[] = [];
let saving = false;
let saveAgain = false;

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
    status(SAVED);
  } catch { status(UNREACHABLE); }
  saving = false;
}

async function saveOwn(id: string): Promise<void> {
  const own = get().own[id];
  if (!db || !own) return;
  try {
    await db.doc(`${base}/${id}`).set({ type: 'challenge', sub: own.sub, text: own.text, scene: own.scene, at: own.at });
    const now = get().own[id];
    if (now) {
      set((s) => ({ own: { ...s.own, [id]: { sub: now.sub, text: now.text, scene: now.scene, at: now.at } } }));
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
  set({ own: rest, work: otherWork, removed: { id, own, starred, work } });
  if (starred) changeSettings((x) => ({ ...x, stars: x.stars.filter((i) => i !== id) }));
  else mirrorLocally();
  db?.doc(`${base}/${id}`).delete().catch(() => status('Could not remove it from your account. It may come back.'));
}

export function undoRemove(): void {
  const r = get().removed;
  if (!r) return;
  addOwn(r.own, r.id);
  if (r.starred) toggleStar(r.id);
  set((s) => ({ removed: null, work: r.work ? { ...s.work, [r.id]: r.work } : s.work }));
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
    if (remote && !saving) set({ settings: readSettings(remote) });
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
}

