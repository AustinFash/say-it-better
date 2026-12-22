/** Everything that happens on a challenge: opening it, talking, grading, coaching. */
import { SUBS, type SubId } from '../data/categories';
import type { Challenge } from '../data/challenges';
import { codeOf, type Sample, use } from './claude';
import { parseFeedback, parseLanguage } from './parse';
import { agentPrompt, challengePrompt, gradePrompt, languagePrompt } from './prompts';
import { newId, readSession } from './settings';
import { challengesIn, find, get, isLocked, say, set, setWork, timeFor, workOn } from './store';
import { addOwn, changeSettings, connectAccount } from './sync';
import { countWords } from './text';
import type { Try } from './types';

const NO_MIC = 'The mic is not available in this window. Open the page in Chrome, or click in the box and use your computer’s dictation.';

/* Opening. The address bar's #name is the open challenge, so Back and bookmarks work. */

export function open(id: string): void {
  if (isLocked(get().phase)) return;
  if (location.hash.slice(1) === id) followHash();
  else location.hash = id || 'home';
}
export const goHome = (): void => open('');

export function followHash(): void {
  const { phase, view } = get();
  if (phase === 'recording') void stopTalking();
  else if (isLocked(phase)) { history.replaceState(null, '', `#${view || 'home'}`); return; }
  const name = location.hash.slice(1);
  const c = find(name);
  const id = c ? name : '';
  if (id === view) return;
  set({ view: id, partial: '', note: '', noteIsError: false });
  if (c) {
    set({ target: c.sub });
    if (get().mic === null && !workOn(id).text) say(NO_MIC);
    if (get().settings.last !== id) changeSettings((s) => ({ ...s, last: id }));
  }
  scrollTo(0, 0);
}

export function openNeighbor(step: 'next' | 'random'): void {
  const c = find(get().view);
  if (!c) return;
  const list = challengesIn(c.sub, get().own);
  const others = list.filter((x) => x.id !== c.id);
  if (!others.length) return;
  open(step === 'next' ? list[(list.findIndex((x) => x.id === c.id) + 1) % list.length].id
    : others[Math.floor(Math.random() * others.length)].id);
}

/* Talking */

let timer: ReturnType<typeof setInterval> | undefined;
let talkingOn = '';
let stopping = false;

const limitFor = (id: string): number => {
  const c = find(id);
  return (c && timeFor(c.sub, get().settings)) || Infinity;
};

function startClock(): void {
  const id = talkingOn;
  const began = performance.now() - workOn(id).secs * 1000;
  clearInterval(timer);
  timer = setInterval(() => {
    const secs = Math.min(limitFor(id), (performance.now() - began) / 1000);
    setWork(id, { secs });
    if (secs >= limitFor(id)) void stopTalking();
  }, 200);
}

const append = (id: string, words: string) => setWork(id, { text: `${workOn(id).text} ${words}`.trim() });

function listening(): void {
  if (get().phase !== 'starting') return;
  set({ phase: 'recording' });
  startClock();
}

function settle(): void {
  clearInterval(timer);
  const { phase, partial } = get();
  if (phase !== 'recording' && phase !== 'starting') return;
  if (partial) append(talkingOn, partial);
  set({ partial: '', phase: 'idle' });
  say(workOn(talkingOn).text ? 'Fix any words it misheard, then hit Grade me.' : 'No words came through. Try again, or type.');
}

/** Must run straight from a click: the browser only opens the mic for one. */
export function startTalking(): void {
  const { mic, view, phase } = get();
  if (!mic || !view || isLocked(phase)) return;
  const started = mic.start();
  talkingOn = view;
  set({ phase: 'starting', note: '' });
  Promise.resolve(started).then(listening).catch((e: unknown) => {
    clearInterval(timer);
    set({ phase: 'idle' });
    if (codeOf(e) === 'not_granted') {
      set({ mic: null });
      say('The mic is off for this page. You can type, or use your computer’s dictation in the box.', true);
    } else say('The mic did not start. Try again, or type.', true);
  });
}

export async function stopTalking(): Promise<void> {
  const { mic } = get();
  if (stopping || !mic) return;
  stopping = true;
  clearInterval(timer);
  try { await mic.stop(); } catch { /* It had already stopped. */ }
  stopping = false;
  settle();
}

export async function connectMic(): Promise<void> {
  const mic = await use('dictation');
  set({ mic });
  if (!mic) { if (get().view && !get().note) say(NO_MIC); return; }
  const active = () => ['starting', 'recording'].includes(get().phase);
  mic.onPartial(({ text }) => { if (active()) set({ partial: text }); });
  mic.onFinal(({ text }) => { if (active()) { set({ partial: '' }); append(talkingOn, text); } });
  mic.onState(({ state }) => {
    if (state === 'listening') listening();
    else if (state === 'idle' && get().phase === 'recording' && !stopping) settle();
  });
}

/* Claude */

let sampler: Promise<Sample | null> | undefined;
export const connectClaude = (): Promise<Sample | null> => (sampler ??= use('sample'));

async function claude(): Promise<Sample> {
  const s = await connectClaude();
  if (!s) throw Object.assign(new Error('No Claude here'), { code: 'unavailable' });
  return s;
}

const explain = (e: unknown, fallback: string): string => ({
  not_granted: 'This needs your OK to ask Claude. Try again and allow it.',
  rate_limited: 'You have hit a usage limit. Wait a bit, then try again.',
  unavailable: 'Claude is not available in this window. Open the page on claude.ai while signed in.',
}[codeOf(e)] ?? fallback);

export async function grade(): Promise<void> {
  const { view: id, phase, settings } = get();
  const c = find(id);
  const { text: raw, secs, tries } = workOn(id);
  const text = raw.trim();
  if (!c || isLocked(phase)) return;
  if (countWords(text) < 8) { say('Give it a couple of sentences first, so there is something to grade.', true); return; }
  set({ phase: 'grading' });
  say('Reading what you said…');
  try {
    const fb = parseFeedback(await (await claude()).json(gradePrompt(c, text, settings, tries.at(-1)), { cache: false }));
    const t: Try = { id: newId('t'), text, secs, fb };
    setWork(id, { tries: [...tries, t], done: true });
    set({ phase: 'idle' });
    say('');
    void coachLanguage(c, t);
    if (runsPrompt(c.sub)) void runPrompt(c, t);
  } catch (e) {
    set({ phase: 'idle' });
    say(explain(e, 'Grading did not go through. Your words are still here, so try again.'), true);
  }
}

export const runsPrompt = (sub: SubId): boolean => ['prompt', 'agent'].includes(SUBS[sub].kind);

const patchTry = (id: string, tryId: string, patch: Partial<Try>) =>
  setWork(id, { tries: workOn(id).tries.map((t) => (t.id === tryId ? { ...t, ...patch } : t)) });

async function whileBusy(key: string, job: () => Promise<void>): Promise<void> {
  if (get().busy[key]) return;
  set((s) => ({ busy: { ...s.busy, [key]: true } }));
  await job();
  set((s) => ({ busy: { ...s.busy, [key]: false } }));
}

export const coachLanguage = (c: Challenge, t: Try): Promise<void> => whileBusy(`${t.id}:lang`, async () => {
  try {
    const lang = parseLanguage(await (await claude()).json(languagePrompt(c, t.text, get().settings.words), { cache: false }), t.text);
    patchTry(c.id, t.id, { lang });
    const word = lang.word?.word;
    if (word) changeSettings((s) => ({ ...s, words: [...s.words, word].slice(-200) }));
  } catch { patchTry(c.id, t.id, { lang: null }); }
});

export const runPrompt = (c: Challenge, t: Try): Promise<void> => whileBusy(`${t.id}:out`, async () => {
  try {
    const input = SUBS[c.sub].kind === 'agent' ? agentPrompt(t.text) : t.text;
    patchTry(c.id, t.id, { out: (await (await claude())(input, { cache: false })).text });
  } catch { patchTry(c.id, t.id, { out: '' }); }
});

export function tryAgain(): void {
  setWork(get().view, { text: '', secs: 0, done: false });
  say('');
  scrollTo(0, 0);
}
export function clearWords(): void {
  setWork(get().view, { text: '', secs: 0 });
  say('');
}

/* New challenges */

export async function generate(): Promise<void> {
  const { phase, target, topic, settings, own } = get();
  if (isLocked(phase)) return;
  set({ phase: 'making' });
  say('Generating a challenge…');
  try {
    const existing = challengesIn(target, own).map((c) => c.text);
    const r = (await (await claude()).json(
      challengePrompt(target, topic.trim(), settings.focus, timeFor(target, settings), existing), { cache: false },
    )) as { challenge?: unknown; scene?: unknown } | null;
    if (!r?.challenge) throw new Error('Unexpected answer');
    set({ phase: 'idle', topic: '', note: '' });
    open(addOwn({ sub: target, text: String(r.challenge), scene: String(r.scene ?? '') }));
  } catch (e) {
    set({ phase: 'idle' });
    say(explain(e, 'That did not go through. Try again.'), true);
  }
}

export function useMyWords(): void {
  const { topic, target, phase } = get();
  if (!topic.trim() || isLocked(phase)) return;
  set({ topic: '' });
  open(addOwn({ sub: target, text: topic.trim(), scene: '' }));
}

/* Start */

export function start(): void {
  addEventListener('hashchange', followHash);
  followHash();
  void connectMic();
  void connectClaude();
  // A challenge of your own may only be known once the account answers.
  void connectAccount(() => { if (!get().view) followHash(); });

  const hot = window.claude?.hot;
  const restore = (data: unknown) => {
    const s = readSession(data);
    if (!s) return;
    set((now) => ({ work: { ...s.work, ...now.work }, topic: now.topic || s.topic }));
    if (!get().view && s.view && find(s.view)) open(s.view);
  };
  if (hot?.ready) hot.ready(restore); else restore(hot?.data);
  hot?.snapshot?.(() => ({ work: get().work, topic: get().topic, view: get().view }));
}
